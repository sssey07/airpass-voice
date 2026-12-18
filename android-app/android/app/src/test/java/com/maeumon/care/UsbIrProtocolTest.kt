package com.maeumon.care

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * Kotlin 포팅(UsbIrProtocol)이 Python 원본(ocrustar_ir.py)과 바이트 단위로 같은지 검증한다.
 * 기대값은 모두 ocrustar_ir.py 가 실제로 만든 출력이다.
 */
class UsbIrProtocolTest {

    private val tSam = intArrayOf(
        4500, 4500, 560, 1690, 560, 1690, 560, 1690, 560, 560, 560, 560, 560, 560, 560, 560,
        560, 560, 560, 1690, 560, 1690, 560, 1690, 560, 560, 560, 560, 560, 560, 560, 560,
        560, 560, 560, 560, 560, 1690, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560,
        560, 560, 1690, 560, 560, 560, 1690, 560, 1690, 560, 1690, 560, 1690, 560, 1690, 560,
        1690, 560, 40000
    )

    private val tLg = intArrayOf(
        9000, 4500, 560, 560, 560, 560, 560, 1690, 560, 560, 560, 560, 560, 560, 560, 560,
        560, 560, 560, 1690, 560, 1690, 560, 560, 560, 1690, 560, 1690, 560, 1690, 560, 1690,
        560, 1690, 560, 560, 560, 560, 560, 560, 560, 1690, 560, 560, 560, 560, 560, 560, 560,
        560, 560, 1690, 560, 1690, 560, 1690, 560, 560, 560, 1690, 560, 1690, 560, 1690, 560,
        1690, 560, 40000
    )

    @Test
    fun mangleAndLebMatchPython() {
        assertEquals(0xE3, UsbIrProtocol.mangleByte(0x38))
        assertArrayEquals(intArrayOf(0), UsbIrProtocol.leb128Encode(0))
        assertArrayEquals(intArrayOf(1), UsbIrProtocol.leb128Encode(1))
        assertArrayEquals(intArrayOf(6), UsbIrProtocol.leb128Encode(100))
        assertArrayEquals(intArrayOf(127), UsbIrProtocol.leb128Encode(2032))
        assertArrayEquals(intArrayOf(241, 15), UsbIrProtocol.leb128Encode(2033))
        assertArrayEquals(intArrayOf(192, 184, 2), UsbIrProtocol.leb128Encode(40000))
    }

    @Test
    fun waveformsMatchPython() {
        assertArrayEquals(tSam, UsbIrProtocol.samsung32Timings(0x07, 0x02))
        assertArrayEquals(tLg, UsbIrProtocol.necTimings(0x04, 0x08))
    }

    @Test
    fun compressAndHuffmanMatchPython() {
        val compressed = UsbIrProtocol.compressPulses(tSam)
        assertEquals(
            "236a2323ffffff94239423010101000000000001010100000000000001000000000000010001010101010123c0b802",
            UsbIrProtocol.toHex(compressed)
        )
        val huff = UsbIrProtocol.huffmanEncode(compressed)
        assertEquals(
            "000900001201000e0200012300066a0001940002b80001c00001ff000307dcedffffdbdaa0540404aaadd77c00",
            UsbIrProtocol.toHex(huff)
        )
    }

    @Test
    fun encodeIrD226SamsungPowerMatchesPython() {
        val frames = UsbIrProtocol.encodeIr(38000, tSam, UsbIrProtocol.D226)
        assertEquals(1, frames.size)
        assertEquals(54, frames[0].size)
        assertEquals(
            "ffffffffd6ef09ff4b000900001201000e0200012300066a0001940002b80001c00001ff000307dcedffffdbdaa0540404aaadd77c00",
            UsbIrProtocol.toHex(frames[0])
        )
    }

    @Test
    fun encodeIrD552SamsungPowerMatchesPython() {
        val frames = UsbIrProtocol.encodeIr(38000, tSam, UsbIrProtocol.D552)
        assertEquals(1, frames.size)
        assertEquals(
            "ffffffffd6ef09ff0b236a2323ffffff94239423010101000000000001010100000000000001000000000000010001010101010123c0b802",
            UsbIrProtocol.toHex(frames[0])
        )
    }

    @Test
    fun encodeIrD226LgPowerMatchesPython() {
        val frames = UsbIrProtocol.encodeIr(38000, tLg, UsbIrProtocol.D226)
        assertEquals(
            "ffffffffd6ef09ffd3000b0000100100100200012300054600016a0001940001a80001b80001c00001ff000307b8eee666aa617effcc1fbfc617157400",
            UsbIrProtocol.toHex(frames[0])
        )
    }

    @Test
    fun encodeIrD552LgPowerMatchesPython() {
        val frames = UsbIrProtocol.encodeIr(38000, tLg, UsbIrProtocol.D552)
        assertEquals(
            "ffffffffd6ef09ff0b236a2323ffffffa8469423000001000000000001010001010101010000000100000000010101000101010123c0b802",
            UsbIrProtocol.toHex(frames[0])
        )
    }

    @Test
    fun multiFrameSplittingWithChecksumMatchesPython() {
        val longTimings = tSam + UsbIrProtocol.samsung32Timings(0x07, 0x12)
        val d226 = UsbIrProtocol.encodeIr(38000, longTimings, UsbIrProtocol.D226)
        assertEquals(listOf(63, 2), d226.map { it.size })
        assertEquals(
            "ffffffffd6ef09ff13000900002401001c0200022300096a0001940004b80002c00002ff00030495494a52f2f3f07e0606fff965b5de5e7e0fc0cc6f7f2c13b6b0",
            UsbIrProtocol.toHex(concat(d226))
        )
        val d552 = UsbIrProtocol.encodeIr(38000, longTimings, UsbIrProtocol.D552)
        assertEquals(listOf(63, 34), d552.map { it.size })
        assertEquals(
            "ffffffffd6ef09ff15236a2323ffffff94239423010101000000000001010100000000000001000000000000010001010101010123c0b8029423942301010301000000000001010100000000000001000001000000010001010001010123c0b802",
            UsbIrProtocol.toHex(concat(d552))
        )
    }

    @Test
    fun decodeLearnedSignalMatchesPython() {
        val raw = byteArrayOf(0x10, 0x20, 0xFF.toByte(), 0x30, 0xFF.toByte(), 0xFF.toByte(), 0xFE.toByte(), 0x00)
        assertArrayEquals(intArrayOf(256, 512, 4848, 12224, 0), UsbIrProtocol.decodeLearnedSignal(raw))
    }

    @Test
    fun deviceTypeMappingMatchesPython() {
        assertEquals(UsbIrProtocol.D226, UsbIrProtocol.deviceTypeFromId(0x02, 0xAA))
        assertEquals(UsbIrProtocol.D552, UsbIrProtocol.deviceTypeFromId(0x70, 0x01))
        assertEquals("", UsbIrProtocol.deviceTypeFromId(0x11, 0x22))
    }

    @Test
    fun builtInProfilesResolveMainTvButtons() {
        val samPower = UsbIrProtocol.timingsForKey("samsung_707_ok", "power")
        assertNotNull(samPower)
        assertArrayEquals(tSam, samPower!!.first)
        assertEquals(38000, samPower.second)

        val lgPower = UsbIrProtocol.timingsForKey("lg_tv", "power")
        assertNotNull(lgPower)
        assertArrayEquals(tLg, lgPower!!.first)

        assertNotNull(UsbIrProtocol.timingsForKey("samsung_std", "9"))
        assertNotNull(UsbIrProtocol.timingsForKey("smb_universal", "vol_up"))
        assertNotNull(UsbIrProtocol.timingsForKey("iptv_kt", "power"))
        assertNull(UsbIrProtocol.timingsForKey("lg_tv", "없는버튼"))
    }

    private fun concat(list: List<ByteArray>): ByteArray {
        val out = java.io.ByteArrayOutputStream()
        for (b in list) out.write(b)
        return out.toByteArray()
    }
}
