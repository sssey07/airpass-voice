package com.maeumon.care

import java.io.ByteArrayOutputStream
import java.util.Locale

/**
 * UsbIrProtocol.kt — Ocrustar / ElkSmart USB-C 적외선 동글(Smart IR Blaster) 프로토콜 (순수 Kotlin)
 *
 * PC 브릿지의 ocrustar_ir.py(Python, 2026-12-14 검증)를 안드로이드 네이티브용으로 그대로 옮긴 것.
 *   · VID 0x045C · PID 0x02AA(외 10종) · 벌크 OUT 0x01 / IN 0x81
 *   · 핸드셰이크 FC FC FC FC → XX YY → FA FA FA FA
 *   · 송신 프리앰블 FF FF FF FF · 학습 FE FE FE FE / FD FD FD FD
 *   · D226 = 펄스 사전 압축 + 허프만 · D552 = 펄스 사전 압축만
 *
 * Android 프레임워크에 의존하지 않으므로 JVM 단위 테스트로 검증한다(UsbIrProtocolTest).
 */
object UsbIrProtocol {

    const val D226 = "d226"
    const val D552 = "d552"
    const val FREQ_DEFAULT = 38000

    const val TOKEN_HELLO = 0xFC
    const val TOKEN_ACK = 0xFA
    const val TOKEN_LEARN_ON = 0xFE
    const val TOKEN_LEARN_OFF = 0xFD
    const val TOKEN_PREAMBLE = 0xFF
    const val TOKEN_SERIAL = 0xFB

    const val EP_OUT_DEFAULT = 0x01
    const val EP_IN_DEFAULT = 0x81

    // ---- 1. 바이트 변형(mangle) · 체크섬 · LEB128 ----

    /** 비트를 거꾸로 뒤집고 반전한다. (0x38 → 0xE3) */
    fun mangleByte(value: Int): Int {
        var v = value and 0xFF
        var rev = 0
        for (i in 0 until 8) {
            rev = (rev shl 1) or (v and 1)
            v = v shr 1
        }
        return rev.inv() and 0xFF
    }

    /** 62바이트 가득 찬 프레임의 체크섬 1바이트. */
    fun frameChecksum(frame: ByteArray): Int {
        var s = 0
        for (i in 0 until 62) s += frame[i].toInt() and 0xFF
        val raw = (s and 0xF0) or ((s shr 8) and 0x0F)
        return mangleByte(raw)
    }

    /**
     * 타이밍(µs) 인코딩.
     *   · 2032µs 이하 : 한 바이트 = round(µs/16)  (0·1 은 사전 색인이라 그대로)
     *   · 2032µs 초과: µs 원값을 그대로 LEB128 (프리스케일 없음)
     *   0xFF 는 구분자로 예약돼 있어 0xFE 로 바꿔 내보낸다.
     */
    fun leb128Encode(valueIn: Int): IntArray {
        val value = valueIn
        if (value <= 2032) {
            val q = if (value == 0 || value == 1) value else Math.floor(value / 16.0 + 0.5).toInt()
            return intArrayOf(q and 0xFF)
        }
        val out = ArrayList<Int>()
        var raw = value
        while (true) {
            var byte = raw and 0x7F
            raw = raw shr 7
            if (raw != 0) byte = byte or 0x80
            if ((byte and 0xFF) == 0xFF) byte = 0xFE
            out.add(byte and 0xFF)
            if (raw == 0) break
        }
        return out.toIntArray()
    }

    private fun ByteArrayOutputStream.writeInts(arr: IntArray) {
        for (v in arr) write(v and 0xFF)
    }

    data class Pulse(val mark: Int, val space: Int)

    // ---- 2. 펄스 사전 압축 — [mark, space, …] µs ----

    private fun pairsOf(timings: IntArray): List<Pulse> {
        val out = ArrayList<Pulse>()
        var i = 0
        while (i < timings.size) {
            val mark = maxOf(0, timings[i])
            val space = if (i + 1 < timings.size) maxOf(0, timings[i + 1]) else 10000
            out.add(Pulse(mark, space))
            i += 2
        }
        return out
    }

    /**
     * 가장 흔한 (mark, space) 두 쌍을 사전으로 삼아 0x00 / 0x01 로 줄인다.
     * 출력: [pair1.mark][pair1.space][pair0.mark][pair0.space] FF FF FF [본문…]
     *       (긴 쌍 pair1 이 먼저, 짧은 쌍 pair0 이 나중 — 기기 펌웨어 순서)
     */
    fun compressPulses(timings: IntArray): ByteArray {
        val pairs = pairsOf(timings)
        if (pairs.isEmpty()) return ByteArray(0)

        // python Counter.most_common(2): 개수 내림차순, 동점이면 먼저 나온 쌍 우선
        val counts = LinkedHashMap<Pulse, Int>()
        for (p in pairs) counts[p] = (counts[p] ?: 0) + 1
        val ranked = counts.entries.sortedWith(compareByDescending<Map.Entry<Pulse, Int>> { it.value })
        var top2 = ranked.take(2).map { it.key }.toMutableList()
        if (top2.size == 1) top2.add(top2[0])
        top2.sortBy { it.mark + it.space }
        val pair0 = top2[0]
        val pair1 = top2[1]

        val out = ByteArrayOutputStream()
        out.writeInts(leb128Encode(pair1.mark))
        out.writeInts(leb128Encode(pair1.space))
        out.writeInts(leb128Encode(pair0.mark))
        out.writeInts(leb128Encode(pair0.space))
        out.write(0xFF); out.write(0xFF); out.write(0xFF)

        for (pair in pairs) {
            if (pair == pair0) {
                out.write(0x00)
            } else if (pair == pair1) {
                out.write(0x01)
            } else {
                out.writeInts(leb128Encode(pair.mark))
                out.writeInts(leb128Encode(pair.space))
            }
        }
        return out.toByteArray()
    }

    // ---- 3. 허프만(D226) — Java PriorityQueue 와 같은 동점 처리 ----

    private open class Node(val weight: Int)
    private class Leaf(weight: Int, val symbol: Int) : Node(weight)
    private class Branch(val left: Node, val right: Node) : Node(left.weight + right.weight)

    /** OpenJDK java.util.PriorityQueue 의 최소 힙을 그대로 옮긴 것 (동점일 때 순서 보존). */
    private class JavaPriorityQueue {
        private val q = ArrayList<Node>()
        val size: Int get() = q.size

        fun offer(item: Node) {
            q.add(item)
            siftUp(q.size - 1, item)
        }

        fun poll(): Node? {
            if (q.isEmpty()) return null
            val result = q[0]
            val last = q.removeAt(q.size - 1)
            if (q.isNotEmpty()) siftDown(0, last)
            return result
        }

        private fun siftUp(kIn: Int, x: Node) {
            var k = kIn
            while (k > 0) {
                val parent = (k - 1) shr 1
                val e = q[parent]
                if (x.weight >= e.weight) break
                q[k] = e
                k = parent
            }
            q[k] = x
        }

        private fun siftDown(kIn: Int, x: Node) {
            var k = kIn
            val half = q.size shr 1
            while (k < half) {
                var child = (k shl 1) + 1
                var c = q[child]
                val right = child + 1
                if (right < q.size && c.weight > q[right].weight) {
                    child = right
                    c = q[child]
                }
                if (x.weight <= c.weight) break
                q[k] = c
                k = child
            }
            q[k] = x
        }
    }

    /**
     * 펄스 압축 결과 바이트열을 허프만 부호화한다.
     * 형식: [기호수 2B][기호 1B · weight 2B]*[패딩 비트수 1B][비트스트림]
     */
    fun huffmanEncode(dataIn: ByteArray): ByteArray {
        if (dataIn.isEmpty()) return dataIn
        val data = dataIn

        val freq = IntArray(256)
        for (b in data) freq[b.toInt() and 0xFF]++

        val pq = JavaPriorityQueue()
        for (i in 0 until 256) if (freq[i] > 0) pq.offer(Leaf(freq[i], i))
        if (pq.size == 0) return data

        val codes = ArrayList<Triple<Int, Int, String>>() // symbol, weight, bits
        if (pq.size == 1) {
            // 기호가 하나뿐이면 부호 길이가 0 이 되어 비트스트림이 비어 버린다 → 한 비트 부여
            val only = pq.poll() as Leaf
            codes.add(Triple(only.symbol, only.weight, "0"))
        } else {
            while (pq.size > 1) {
                val left = pq.poll()!!
                val right = pq.poll()!!
                pq.offer(Branch(left, right))
            }
            fun walk(node: Node?, path: String) {
                when (node) {
                    is Leaf -> codes.add(Triple(node.symbol, node.weight, if (path.isEmpty()) "0" else path))
                    is Branch -> {
                        walk(node.left, path + "0")
                        walk(node.right, path + "1")
                    }
                }
            }
            walk(pq.poll(), "")
        }

        codes.sortBy { it.first }
        val codeMap = HashMap<Int, String>()
        for (c in codes) codeMap[c.first] = c.third

        val out = ByteArrayOutputStream()
        out.write((codes.size shr 8) and 0xFF)
        out.write(codes.size and 0xFF)
        for (c in codes) {
            out.write(c.first and 0xFF)
            out.write((c.second shr 8) and 0xFF)
            out.write(c.second and 0xFF)
        }

        val bits = StringBuilder()
        for (b in data) bits.append(codeMap[b.toInt() and 0xFF])
        val pad = (8 - (bits.length % 8)) % 8
        for (i in 0 until pad) bits.append('0')
        out.write(pad and 0xFF)

        var i = 0
        while (i < bits.length) {
            out.write(bits.substring(i, i + 8).toInt(2))
            i += 8
        }
        return out.toByteArray()
    }

    // ---- 4. 프레임 만들기 — 송신 ----

    /**
     * 타이밍 → USB 벌크 프레임 목록.
     * 1) 펄스 압축  2) D226 이면 허프만  3) 머리말(프리앰블·주파수·길이)
     * 4) 62바이트씩 나누고 가득 찬 프레임에만 체크섬 1바이트
     */
    fun encodeIr(freqHzIn: Int, timings: IntArray, deviceType: String = D226): List<ByteArray> {
        val freq = if (freqHzIn == 0) FREQ_DEFAULT else freqHzIn
        val compressed = compressPulses(timings)
        val payload = if (deviceType == D226) huffmanEncode(compressed) else compressed

        val f = freq + 0x7FFFF
        val msg = ByteArrayOutputStream()
        msg.write(0xFF); msg.write(0xFF); msg.write(0xFF); msg.write(0xFF)
        msg.write(mangleByte(f shr 8))
        msg.write(mangleByte(f shr 16))
        msg.write(mangleByte(f))
        msg.write(mangleByte(payload.size shr 8))
        msg.write(mangleByte(payload.size))
        msg.write(payload)

        val bytes = msg.toByteArray()
        val frames = ArrayList<ByteArray>()
        var offset = 0
        while (offset < bytes.size) {
            val size = minOf(62, bytes.size - offset)
            if (size == 62) {
                val buf = ByteArray(63)
                System.arraycopy(bytes, offset, buf, 0, 62)
                buf[62] = frameChecksum(buf).toByte()
                frames.add(buf)
            } else {
                frames.add(bytes.copyOfRange(offset, offset + size))
            }
            offset += size
        }
        return frames
    }

    // ---- 5. 학습 결과 디코드 ----

    /** 학습 모드가 돌려준 원시 바이트 → 타이밍(µs). 0xFF 는 4080µs 를 쌓아 둔다. */
    fun decodeLearnedSignal(raw: ByteArray): IntArray {
        val timings = ArrayList<Int>()
        var carry = 0
        for (b in raw) {
            val v = b.toInt() and 0xFF
            if (v < 0xFF) {
                timings.add(v * 16 + carry)
                carry = 0
            } else {
                carry += 0xFF0
            }
        }
        return timings.toIntArray()
    }

    // ---- 6. 표준 파형 — NEC / Samsung32 ----

    private val NEC_LEAD = intArrayOf(9000, 4500)
    private val SAMSUNG_LEAD = intArrayOf(4500, 4500)
    private val BIT0 = intArrayOf(560, 560)
    private val BIT1 = intArrayOf(560, 1690)
    private const val STOP_MARK = 560
    private const val GAP = 40000

    private fun waveform(lead: IntArray, dataBytes: IntArray): IntArray {
        val out = ArrayList<Int>(2 + dataBytes.size * 16 + 2)
        out.add(lead[0]); out.add(lead[1])
        for (byte in dataBytes) {
            val v = byte and 0xFF
            for (i in 0 until 8) {
                val bit = (v shr i) and 1
                val p = if (bit == 1) BIT1 else BIT0
                out.add(p[0]); out.add(p[1])
            }
        }
        out.add(STOP_MARK)
        out.add(GAP)
        return out.toIntArray()
    }

    /** NEC1 (38kHz): 9000/4500 → address · ~address · command · ~command. */
    fun necTimings(address: Int, command: Int): IntArray {
        val a = address and 0xFF
        val c = command and 0xFF
        return waveform(NEC_LEAD, intArrayOf(a, a.inv() and 0xFF, c, c.inv() and 0xFF))
    }

    /** Samsung32 (38kHz): 4500/4500 → address · address · command · ~command. */
    fun samsung32Timings(address: Int, command: Int): IntArray {
        val a = address and 0xFF
        val c = command and 0xFF
        return waveform(SAMSUNG_LEAD, intArrayOf(a, a, c, c.inv() and 0xFF))
    }

    // ---- 7. 프로토콜별 버튼 코드 표 (앱의 프로토콜 이름과 1:1) ----

    data class Profile(
        val label: String,
        val waveform: String, // "samsung32" | "nec"
        val address: Int,
        val freq: Int,
        val codes: Map<String, Int>
    )

    private val SAMSUNG_CODES = mapOf(
        "power" to 0x02, "vol_up" to 0x07, "vol_down" to 0x0B, "mute" to 0x0F,
        "ch_up" to 0x12, "ch_down" to 0x10, "back" to 0x58, "ok" to 0x68,
        "home" to 0x79, "menu" to 0x1A, "source" to 0x01,
        "hdmi1" to 0xA0, "hdmi2" to 0xA1, "hdmi3" to 0xA2, "hdmi4" to 0xA3,
        "dvi" to 0xB0, "vga" to 0xB1,
        "up" to 0x60, "down" to 0x61, "left" to 0x65, "right" to 0x62,
        "0" to 0x11, "1" to 0x04, "2" to 0x05, "3" to 0x06, "4" to 0x08,
        "5" to 0x09, "6" to 0x0A, "7" to 0x0C, "8" to 0x0D, "9" to 0x0E
    )

    private val LG_CODES = mapOf(
        "power" to 0x08, "vol_up" to 0x02, "vol_down" to 0x03, "mute" to 0x09,
        "ch_up" to 0x00, "ch_down" to 0x01, "back" to 0x28, "ok" to 0x44, "home" to 0x43,
        "source" to 0x0B, "hdmi1" to 0xC6, "hdmi2" to 0xCC, "hdmi3" to 0xE9, "hdmi4" to 0xDA,
        "dvi" to 0xC7, "vga" to 0xC8,
        "up" to 0x40, "down" to 0x41, "left" to 0x07, "right" to 0x06,
        "0" to 0x10, "1" to 0x11, "2" to 0x12, "3" to 0x13, "4" to 0x14,
        "5" to 0x15, "6" to 0x16, "7" to 0x17, "8" to 0x18, "9" to 0x19
    )

    private val KT_CODES = mapOf(
        "power" to 0x0C, "vol_up" to 0x10, "vol_down" to 0x11, "mute" to 0x0D,
        "ch_up" to 0x20, "ch_down" to 0x21, "back" to 0x5A, "ok" to 0x57, "home" to 0x50,
        "menu" to 0x52, "source" to 0x56,
        "up" to 0x60, "down" to 0x61, "left" to 0x62, "right" to 0x63,
        "0" to 0x0A, "1" to 0x01, "2" to 0x02, "3" to 0x03, "4" to 0x04,
        "5" to 0x05, "6" to 0x06, "7" to 0x07, "8" to 0x08, "9" to 0x09
    )

    private val SMB_CODES = mapOf(
        "power" to 0x45, "mute" to 0x47, "vol_up" to 0x15, "vol_down" to 0x07,
        "ch_up" to 0x46, "ch_down" to 0x44, "back" to 0x43, "ok" to 0x40, "source" to 0x43,
        "hdmi1" to 0x01, "hdmi2" to 0x02, "hdmi3" to 0x03, "hdmi4" to 0x04,
        "dvi" to 0x05, "vga" to 0x06,
        "0" to 0x16, "1" to 0x0C, "2" to 0x18, "3" to 0x5E, "4" to 0x08,
        "5" to 0x1C, "6" to 0x5A, "7" to 0x42, "8" to 0x52, "9" to 0x4A
    )

    private val IPTV_KT_CODES = mapOf(
        "power" to 0x0A, "mute" to 0x0E, "vol_up" to 0x12, "vol_down" to 0x13,
        "ch_up" to 0x10, "ch_down" to 0x11, "back" to 0x19, "ok" to 0x15, "source" to 0x1C,
        "hdmi1" to 0x1C, "hdmi2" to 0x1D, "hdmi3" to 0x1E, "hdmi4" to 0x1F,
        "dvi" to 0x1C, "vga" to 0x1C,
        "0" to 0x20, "1" to 0x21, "2" to 0x22, "3" to 0x23, "4" to 0x24,
        "5" to 0x25, "6" to 0x26, "7" to 0x27, "8" to 0x28, "9" to 0x29
    )

    private val IPTV_SK_CODES = mapOf(
        "power" to 0x08, "mute" to 0x09, "vol_up" to 0x02, "vol_down" to 0x03,
        "ch_up" to 0x00, "ch_down" to 0x01, "back" to 0x28, "ok" to 0x44, "source" to 0x0B,
        "hdmi1" to 0x0B, "hdmi2" to 0x0C, "hdmi3" to 0x0D, "hdmi4" to 0x0E,
        "dvi" to 0x0B, "vga" to 0x0B,
        "0" to 0x10, "1" to 0x11, "2" to 0x12, "3" to 0x13, "4" to 0x14,
        "5" to 0x15, "6" to 0x16, "7" to 0x17, "8" to 0x18, "9" to 0x19
    )

    private val IPTV_LGU_CODES = mapOf(
        "power" to 0x0C, "mute" to 0x0D, "vol_up" to 0x10, "vol_down" to 0x11,
        "ch_up" to 0x12, "ch_down" to 0x13, "back" to 0x1A, "ok" to 0x15, "source" to 0x18,
        "hdmi1" to 0x18, "hdmi2" to 0x19, "hdmi3" to 0x1A, "hdmi4" to 0x1B,
        "dvi" to 0x18, "vga" to 0x18,
        "0" to 0x00, "1" to 0x01, "2" to 0x02, "3" to 0x03, "4" to 0x04,
        "5" to 0x05, "6" to 0x06, "7" to 0x07, "8" to 0x08, "9" to 0x09
    )

    val PROFILES: Map<String, Profile> = mapOf(
        "samsung_707_ok" to Profile("삼성 TV", "samsung32", 0x07, 38000, SAMSUNG_CODES),
        "samsung_lg" to Profile("삼성 TV", "samsung32", 0x07, 38000, SAMSUNG_CODES),
        "samsung_std" to Profile("삼성 TV 표준", "samsung32", 0x07, 38000, SAMSUNG_CODES),
        "samsung" to Profile("삼성 TV", "samsung32", 0x07, 38000, SAMSUNG_CODES),
        "lg_tv" to Profile("LG TV", "nec", 0x04, 38000, LG_CODES),
        "lg" to Profile("LG TV", "nec", 0x04, 38000, LG_CODES),
        "smb_universal" to Profile("중소기업범용 TV", "nec", 0x00, 38000, SMB_CODES),
        "iptv_kt" to Profile("IPTV KT 지니", "nec", 0x20, 38000, IPTV_KT_CODES),
        "iptv_sk" to Profile("IPTV SK Btv", "nec", 0x04, 38000, IPTV_SK_CODES),
        "iptv_lgu" to Profile("IPTV LG U+", "nec", 0x01, 38000, IPTV_LGU_CODES),
        "kt" to Profile("KT/범용 NEC", "nec", 0x00, 38000, KT_CODES)
    )

    fun profileFor(protocol: String): Profile {
        val key = (protocol.ifBlank { "samsung_707_ok" }).lowercase(Locale.ROOT)
        return PROFILES[key] ?: PROFILES["samsung_707_ok"]!!
    }

    /** 프로토콜 이름 + 버튼 키 → (타이밍 배열, 주파수). 없는 키면 null. */
    fun timingsForKey(protocol: String, key: String): Pair<IntArray, Int>? {
        val p = profileFor(protocol)
        val code = p.codes[key.lowercase(Locale.ROOT)] ?: return null
        val t = if (p.waveform == "samsung32") samsung32Timings(p.address, code) else necTimings(p.address, code)
        return Pair(t, p.freq)
    }

    fun deviceTypeFromId(idA: Int, idB: Int): String = when {
        idA == 0x02 && idB == 0xAA -> D226
        idA == 0x70 && idB == 0x01 -> D552
        else -> ""
    }

    fun deviceLabel(deviceType: String): String = when (deviceType) {
        D226 -> "Ocrustar D226 (허프만 압축)"
        D552 -> "Ocrustar D552 (압축만)"
        else -> ""
    }

    fun toHex(bytes: ByteArray): String {
        val sb = StringBuilder(bytes.size * 2)
        for (b in bytes) sb.append(String.format(Locale.ROOT, "%02x", b.toInt() and 0xFF))
        return sb.toString()
    }
}
