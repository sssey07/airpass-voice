package com.maeumon.care

import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.InputStream
import java.io.OutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.Socket
import java.net.SocketTimeoutException
import java.net.URI
import java.security.SecureRandom
import java.security.cert.X509Certificate
import java.util.Locale
import javax.crypto.Cipher
import javax.crypto.spec.IvParameterSpec
import javax.crypto.spec.SecretKeySpec
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

/**
 * TvNetPlugin.kt — 안드로이드 마음On v3.1 "동글 없는 Wi-Fi TV 제어" 네이티브 플러그인 (JS 이름: TvNet)
 *
 * 지원 (모두 같은 Wi-Fi 안에서 동작, 외부 클라우드·토큰 발급 불필요)
 *  1) 삼성 스마트TV 로컬 제어 — WebSocket ws://<TV_IP>:8001 (보안 wss://<TV_IP>:8002 + 토큰)
 *     · TV 화면에 뜨는 [허용] 1회 → TV가 token 을 내려주고 이후 자동 연결
 *     · ms.remote.control 로 전원·볼륨·채널·방향키·숫자·외부입력 송신
 *  2) LG webOS 로컬 제어 — SSAP WebSocket ws://<TV_IP>:3000 (보안 wss://<TV_IP>:3001)
 *     · pairingType PROMPT → TV 화면 [허용] 1회 → client-key 저장 → 이후 자동 연결
 *     · ssap://audio/volumeUp, ssap://tv/channelUp, ssap://system/turnOff, 방향키(button) 등
 *  3) Broadlink RM4 Mini/Pro (Wi-Fi IR 허브) — UDP 80
 *     · discover(브로드캐스트) → 인증(0x65) → IR 학습(0x6a) / IR 송신(0x6a)
 *     · 구형 TV·IPTV 셋톱박스까지 동글 없이 제어
 *  4) USB 웹캠·USB 마이크 장치 상태 조회 (안드로이드 박스용)
 *
 * ※ 라이브러리(OkHttp 등) 없이 java.net 소켓으로 직접 구현 — 오프라인 빌드 환경 유지.
 */
@CapacitorPlugin(name = "TvNet")
class TvNetPlugin : Plugin() {

    private val ioLock = Any()

    // --- 삼성 ---
    private var samsungWs: MiniWs? = null
    private var samsungHost: String = ""
    private var samsungToken: String = ""

    // --- LG ---
    private var lgWs: MiniWs? = null
    private var lgHost: String = ""
    private var lgClientKey: String = ""

    // --- Broadlink ---
    private var blSocket: DatagramSocket? = null
    private var blHost: InetAddress? = null
    private var blPort: Int = 80
    private var blDevType: Int = 0
    private var blMac: ByteArray = byteArrayOf(0, 0, 0, 0, 0, 0)
    private var blId: Int = 0
    private var blKey: ByteArray = ByteArray(16)
    private var blCount: Int = 0
    private var blAuthed: Boolean = false

    /* =======================================================================
       공통 유틸
       ======================================================================= */

    private fun resolveOnMain(call: PluginCall, obj: JSObject) {
        try {
            val act = bridge.activity
            if (act != null) act.runOnUiThread { call.resolve(obj) } else call.resolve(obj)
        } catch (_: Throwable) {
            try { call.resolve(obj) } catch (_: Throwable) {}
        }
    }

    private fun rejectOnMain(call: PluginCall, msg: String) {
        try {
            val act = bridge.activity
            if (act != null) act.runOnUiThread { call.reject(msg) } else call.reject(msg)
        } catch (_: Throwable) {
            try { call.reject(msg) } catch (_: Throwable) {}
        }
    }

    private fun emit(status: String, detail: String) {
        try {
            val o = JSObject()
            o.put("status", status)
            o.put("detail", detail)
            o.put("ts", System.currentTimeMillis())
            notifyListeners("tvStatus", o)
        } catch (_: Throwable) {}
    }

    /** Wi-Fi(로컬) IPv4 주소 */
    @PluginMethod
    fun getLocalIp(call: PluginCall) {
        val out = JSObject()
        out.put("ok", true)
        out.put("ip", localIpv4() ?: "")
        call.resolve(out)
    }

    private fun localIpv4(): String? {
        try {
            val ifs = NetworkInterface.getNetworkInterfaces()
            var fallback: String? = null
            while (ifs.hasMoreElements()) {
                val nif = ifs.nextElement()
                if (!nif.isUp || nif.isLoopback) continue
                val addrs = nif.inetAddresses
                while (addrs.hasMoreElements()) {
                    val a = addrs.nextElement()
                    if (addressOf(a) && !a.isLoopbackAddress) {
                        val ip = a.hostAddress ?: continue
                        if (ip.startsWith("192.168.") || ip.startsWith("10.") || ip.startsWith("172.")) return ip
                        if (fallback == null) fallback = ip
                    }
                }
            }
            return fallback
        } catch (_: Throwable) {
            return null
        }
    }

    private fun addressOf(a: InetAddress): Boolean = a is java.net.Inet4Address

    /* =======================================================================
       1) SSDP 자동 검색 (삼성 / LG / 안드로이드TV·구글TV / DLNA)
       ======================================================================= */

    @PluginMethod
    fun ssdpScan(call: PluginCall) {
        val timeoutMs = call.getInt("timeoutMs") ?: 2500
        Thread {
            val found = LinkedHashMap<String, JSONObject>()
            try {
                val targets = listOf(
                    "urn:samsung.com:device:RemoteControlReceiver:1",
                    "urn:lge-com:service:webos-second-screen:1",
                    "urn:dial-multiscreen-org:service:dial:1",
                    "ssdp:all"
                )
                val sock = DatagramSocket()
                sock.soTimeout = 700
                sock.broadcast = true
                val group = InetAddress.getByName("239.255.255.250")
                for (st in targets) {
                    val msg = ("M-SEARCH * HTTP/1.1\r\n" +
                            "HOST: 239.255.255.250:1900\r\n" +
                            "MAN: \"ssdp:discover\"\r\n" +
                            "MX: 2\r\n" +
                            "ST: " + st + "\r\n\r\n")
                    val data = msg.toByteArray(Charsets.UTF_8)
                    try {
                        sock.send(DatagramPacket(data, data.size, group, 1900))
                    } catch (_: Throwable) {}
                }
                val deadline = System.currentTimeMillis() + timeoutMs
                val buf = ByteArray(4096)
                while (System.currentTimeMillis() < deadline) {
                    try {
                        val pkt = DatagramPacket(buf, buf.size)
                        sock.receive(pkt)
                        val text = String(pkt.data, 0, pkt.length, Charsets.UTF_8)
                        val headers = parseHeaders(text)
                        val ip = (pkt.address?.hostAddress ?: "").replace("/", "")
                        if (ip.isEmpty()) continue
                        val location = headers["location"] ?: ""
                        val server = headers["server"] ?: ""
                        val st = headers["st"] ?: headers["nt"] ?: ""
                        val lower = (server + " " + st + " " + location).lowercase(Locale.ROOT)
                        var vendor = ""
                        if (lower.contains("samsung")) vendor = "samsung"
                        else if (lower.contains("lg") || lower.contains("webos") || lower.contains("lge")) vendor = "lg"
                        else if (lower.contains("android") || lower.contains("google") || lower.contains("chromecast")) vendor = "androidtv"
                        var port = 0
                        try {
                            if (location.isNotEmpty()) {
                                val u = URI(location)
                                port = if (u.port > 0) u.port else if (u.scheme == "https") 443 else 80
                            }
                        } catch (_: Throwable) {}
                        if (port == 0) port = if (vendor == "samsung") 8001 else if (vendor == "lg") 3000 else 80
                        val key = ip + ":" + port
                        val name = probeName(location) ?: ""
                        val obj = JSONObject()
                        obj.put("ip", ip)
                        obj.put("port", port)
                        obj.put("vendor", vendor)
                        obj.put("name", name)
                        obj.put("model", server)
                        obj.put("location", location)
                        found[key] = obj
                    } catch (_: SocketTimeoutException) {
                    } catch (_: Throwable) {
                    }
                }
                sock.close()
            } catch (e: Throwable) {
                val err = JSObject()
                err.put("ok", false)
                err.put("message", e.message ?: "SSDP 검색 실패")
                err.put("devices", JSArray())
                resolveOnMain(call, err)
                return@Thread
            }
            val arr = JSArray()
            for (v in found.values) arr.put(JSONObject(v.toString()))
            val out = JSObject()
            out.put("ok", true)
            out.put("localIp", localIpv4() ?: "")
            out.put("devices", arr)
            resolveOnMain(call, out)
        }.start()
    }

    private fun parseHeaders(text: String): Map<String, String> {
        val map = HashMap<String, String>()
        for (line in text.split("\r\n", "\n")) {
            val i = line.indexOf(':')
            if (i <= 0) continue
            map[line.substring(0, i).trim().lowercase(Locale.ROOT)] = line.substring(i + 1).trim()
        }
        return map
    }

    /** SSDP LOCATION 의 기기 설명 XML 에서 friendlyName / modelName 추출 (실패해도 무시) */
    private fun probeName(locationUrl: String): String? {
        if (locationUrl.isBlank()) return null
        try {
            val u = URI(locationUrl)
            val host = u.host ?: return null
            val port = if (u.port > 0) u.port else if (u.scheme == "https") 443 else 80
            val path = if (u.rawPath.isNullOrEmpty()) "/" else u.rawPath
            val body = httpGet(host, port, path, u.scheme == "https", 1500) ?: return null
            val fn = Regex("<friendlyName>([^<]*)</friendlyName>").find(body)?.groupValues?.get(1)
            val mn = Regex("<modelName>([^<]*)</modelName>").find(body)?.groupValues?.get(1)
            val out = listOfNotNull(fn, mn).joinToString(" ").trim()
            return if (out.isEmpty()) null else out
        } catch (_: Throwable) {
            return null
        }
    }

    private fun httpGet(host: String, port: Int, path: String, tls: Boolean, timeout: Int): String? {
        var sock: Socket? = null
        try {
            sock = if (tls) insecureSslFactory().createSocket(host, port) as Socket else Socket()
            if (!tls) sock.connect(InetSocketAddress(host, port), timeout)
            sock.soTimeout = timeout
            val req = "GET $path HTTP/1.1\r\nHost: $host:$port\r\nConnection: close\r\n\r\n"
            sock.getOutputStream().write(req.toByteArray(Charsets.UTF_8))
            sock.getOutputStream().flush()
            val raw = sock.getInputStream().readBytesLimited(200_000)
            val idx = raw.indexOf("\r\n\r\n")
            return if (idx >= 0) raw.substring(idx + 4) else raw
        } catch (_: Throwable) {
            return null
        } finally {
            try { sock?.close() } catch (_: Throwable) {}
        }
    }

    private fun InputStream.readBytesLimited(max: Int): String {
        val buf = ByteArray(4096)
        val sb = StringBuilder()
        var total = 0
        try {
            while (true) {
                val n = read(buf)
                if (n <= 0) break
                total += n
                sb.append(String(buf, 0, n, Charsets.UTF_8))
                if (total >= max) break
            }
        } catch (_: Throwable) {
        }
        return sb.toString()
    }

    private fun insecureSslFactory(): SSLSocketFactory {
        val tm = object : X509TrustManager {
            override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) {}
            override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) {}
            override fun getAcceptedIssuers(): Array<X509Certificate> = arrayOf()
        }
        val ctx = SSLContext.getInstance("TLS")
        ctx.init(null, arrayOf<TrustManager>(tm), SecureRandom())
        return ctx.socketFactory
    }

    /* =======================================================================
       2) 삼성 스마트TV 로컬 WebSocket (8001 / 8002 + 토큰)
       ======================================================================= */

    private fun samsungUrl(host: String, port: Int, token: String): String {
        val name = base64("마음On TV 리모컨")
        val base = if (port == 8002) "wss" else "ws"
        var url = "$base://$host:$port/api/v2/channels/samsung.remote.control?name=$name"
        if (token.isNotEmpty()) url += "&token=" + token
        return url
    }

    @PluginMethod
    fun samsungConnect(call: PluginCall) {
        val host = (call.getString("host") ?: "").trim()
        val port = call.getInt("port") ?: 8001
        val token = (call.getString("token") ?: "").trim()
        if (host.isEmpty()) { rejectOnMain(call, "TV IP 주소를 입력해 주세요"); return }
        Thread {
            try {
                samsungWs?.close()
                val ws = MiniWs(samsungUrl(host, port, token), insecure = port == 8002 || (call.getBoolean("insecure") ?: true))
                val newToken = StringBuilder()
                ws.onText = { text ->
                    try {
                        if (text.contains("ms.channel.connect")) {
                            val j = JSONObject(text)
                            val tk = j.optJSONObject("data")?.optString("token") ?: ""
                            if (tk.isNotEmpty()) {
                                newToken.setLength(0)
                                newToken.append(tk)
                                samsungToken = tk
                            }
                            samsungHost = host
                            emit("samsung", "connected")
                        } else if (text.contains("ms.channel.unauthorized")) {
                            emit("samsung", "unauthorized")
                        }
                    } catch (_: Throwable) {}
                }
                ws.onClosed = { emit("samsung", "closed") }
                ws.connect(6000)
                samsungWs = ws
                val out = JSObject()
                out.put("ok", true)
                out.put("host", host)
                out.put("port", port)
                out.put("token", if (newToken.isEmpty()) token else newToken.toString())
                out.put("message", "삼성 TV에 연결되었습니다. TV 화면에 [허용]이 뜨면 눌러 주세요.")
                resolveOnMain(call, out)
            } catch (e: Throwable) {
                val out = JSObject()
                out.put("ok", false)
                out.put("message", "삼성 TV 연결 실패: " + (e.message ?: e.javaClass.simpleName))
                resolveOnMain(call, out)
            }
        }.start()
    }

    @PluginMethod
    fun samsungSend(call: PluginCall) {
        val key = (call.getString("key") ?: "").trim()
        if (key.isEmpty()) { rejectOnMain(call, "보낼 키가 없습니다"); return }
        val ws = samsungWs
        if (ws == null || !ws.isOpen) {
            val out = JSObject(); out.put("ok", false); out.put("message", "삼성 TV가 연결되어 있지 않습니다"); resolveOnMain(call, out); return
        }
        val payload = JSONObject()
            .put("method", "ms.remote.control")
            .put("params", JSONObject()
                .put("Cmd", "Click")
                .put("DataOfCmd", key)
                .put("Option", "false")
                .put("TypeOfRemote", "SendRemoteKey"))
        try {
            ws.sendText(payload.toString())
            val out = JSObject(); out.put("ok", true); out.put("key", key)
            resolveOnMain(call, out)
        } catch (e: Throwable) {
            val out = JSObject(); out.put("ok", false); out.put("message", e.message ?: "송신 실패")
            resolveOnMain(call, out)
        }
    }

    @PluginMethod
    fun samsungDisconnect(call: PluginCall) {
        try { samsungWs?.close() } catch (_: Throwable) {}
        samsungWs = null
        val out = JSObject(); out.put("ok", true); call.resolve(out)
    }

    /* =======================================================================
       3) LG webOS SSAP 로컬 WebSocket (3000 / 3001 + client-key)
       ======================================================================= */

    private fun lgManifest(): JSONObject {
        val perms = JSArray()
        perms.put(JSONObject().put("name", "control_media").put("path", "com.webos.*"))
        perms.put(JSONObject().put("name", "control_app").put("path", "com.webos.*"))
        perms.put(JSONObject().put("name", "read_install_app").put("path", "com.webos.*"))
        perms.put(JSONObject().put("name", "read_system_info").put("path", "com.webos.*"))
        perms.put(JSONObject().put("name", "manage_input").put("path", "com.webos.*"))
        return JSONObject()
            .put("manifestVersion", 1)
            .put("appVersion", "1.0")
            .put("signed", JSONObject().put("appId", "com.maeumon.care.remote").put("vendorId", "com.maeumon.care"))
            .put("permissions", perms)
    }

    @PluginMethod
    fun lgConnect(call: PluginCall) {
        val host = (call.getString("host") ?: "").trim()
        val port = call.getInt("port") ?: 3000
        val clientKey = (call.getString("clientKey") ?: "").trim()
        if (host.isEmpty()) { rejectOnMain(call, "TV IP 주소를 입력해 주세요"); return }
        Thread {
            try {
                lgWs?.close()
                val scheme = if (port == 3001) "wss" else "ws"
                val ws = MiniWs("$scheme://$host:$port", insecure = true)
                val gotKey = StringBuilder()
                val registered = StringBuilder()
                ws.onText = { text ->
                    try {
                        val j = JSONObject(text)
                        val type = j.optString("type")
                        val payload = j.optJSONObject("payload")
                        if (type == "registered") {
                            val ck = payload?.optString("client-key") ?: ""
                            if (ck.isNotEmpty() && ck != "null") {
                                gotKey.setLength(0); gotKey.append(ck); lgClientKey = ck
                            }
                            registered.setLength(0); registered.append("ok")
                            lgHost = host
                            emit("lg", "registered")
                        } else if (type == "error") {
                            registered.setLength(0); registered.append(j.optString("error"))
                            emit("lg", "error: " + j.optString("error"))
                        } else if (payload?.optString("pairingType") == "PROMPT") {
                            emit("lg", "prompt")
                        }
                    } catch (_: Throwable) {}
                }
                ws.onClosed = { emit("lg", "closed") }
                ws.connect(6000)
                val reg = JSONObject()
                    .put("id", "register_0")
                    .put("cmd", "register")
                    .put("payload", JSONObject()
                        .put("forcePairing", false)
                        .put("pairingType", "PROMPT")
                        .put("client-key", clientKey)
                        .put("manifest", lgManifest()))
                ws.sendText(reg.toString())
                lgWs = ws
                // 등록 응답 대기 (최대 6초)
                val deadline = System.currentTimeMillis() + 6000
                while (System.currentTimeMillis() < deadline && registered.isEmpty()) Thread.sleep(100)
                val out = JSObject()
                out.put("ok", true)
                out.put("host", host)
                out.put("port", port)
                out.put("clientKey", if (gotKey.isNotEmpty()) gotKey.toString() else clientKey)
                out.put("registered", registered.toString() == "ok")
                out.put("message", "LG TV에 연결되었습니다. TV 화면에 [허용]이 뜨면 '예'를 눌러 주세요.")
                resolveOnMain(call, out)
            } catch (e: Throwable) {
                val out = JSObject()
                out.put("ok", false)
                out.put("message", "LG TV 연결 실패: " + (e.message ?: e.javaClass.simpleName))
                resolveOnMain(call, out)
            }
        }.start()
    }

    @PluginMethod
    fun lgSend(call: PluginCall) {
        val uri = (call.getString("uri") ?: "").trim()
        if (uri.isEmpty()) { rejectOnMain(call, "보낼 명령(uri)이 없습니다"); return }
        val ws = lgWs
        if (ws == null || !ws.isOpen) {
            val out = JSObject(); out.put("ok", false); out.put("message", "LG TV가 연결되어 있지 않습니다"); resolveOnMain(call, out); return
        }
        try {
            val payloadJson = call.getString("payload") ?: "{}"
            val msg = JSONObject()
                .put("id", "cmd_" + System.currentTimeMillis())
                .put("cmd", call.getString("cmd") ?: "ssap://audio/volumeUp")
                .put("uri", uri)
                .put("payload", JSONObject(payloadJson))
            ws.sendText(msg.toString())
            val out = JSObject(); out.put("ok", true); out.put("uri", uri)
            resolveOnMain(call, out)
        } catch (e: Throwable) {
            val out = JSObject(); out.put("ok", false); out.put("message", e.message ?: "송신 실패")
            resolveOnMain(call, out)
        }
    }

    @PluginMethod
    fun lgDisconnect(call: PluginCall) {
        try { lgWs?.close() } catch (_: Throwable) {}
        lgWs = null
        val out = JSObject(); out.put("ok", true); call.resolve(out)
    }

    /* =======================================================================
       4) Broadlink RM4 Mini/Pro (Wi-Fi IR 허브) — UDP 80
       ======================================================================= */

    @PluginMethod
    fun broadlinkDiscover(call: PluginCall) {
        val timeoutMs = call.getInt("timeoutMs") ?: 3000
        Thread {
            val devices = JSArray()
            try {
                val sock = DatagramSocket()
                sock.broadcast = true
                sock.soTimeout = 800
                val pkt = buildDiscoveryPacket()
                sock.send(DatagramPacket(pkt, pkt.size, InetAddress.getByName("255.255.255.255"), 80))
                val deadline = System.currentTimeMillis() + timeoutMs
                val seen = HashSet<String>()
                val buf = ByteArray(1024)
                while (System.currentTimeMillis() < deadline) {
                    try {
                        val resp = DatagramPacket(buf, buf.size)
                        sock.receive(resp)
                        if (resp.length < 0x40) continue
                        val d = resp.data
                        val devtype = (d[0x34].toInt() and 0xFF) or ((d[0x35].toInt() and 0xFF) shl 8)
                        val mac = byteArrayOf(d[0x3A], d[0x3B], d[0x3C], d[0x3D], d[0x3E], d[0x3F])
                        val macStr = mac.joinToString(":") { String.format(Locale.ROOT, "%02x", it) }
                        val ip = (resp.address?.hostAddress ?: "").replace("/", "")
                        if (!seen.add(ip + macStr)) continue
                        val name = try {
                            String(d, 0x40, (resp.length - 0x40).coerceAtLeast(0), Charsets.UTF_8).split("\u0000")[0]
                        } catch (_: Throwable) { "" }
                        val o = JSONObject()
                        o.put("ip", ip)
                        o.put("mac", macStr)
                        o.put("devtype", devtype)
                        o.put("devtypeHex", String.format(Locale.ROOT, "0x%04x", devtype))
                        o.put("name", if (name.isBlank()) "Broadlink" else name)
                        o.put("locked", if (resp.length > 0x7F) (d[0x7F].toInt() != 0) else false)
                        devices.put(o)
                    } catch (_: SocketTimeoutException) {
                    } catch (_: Throwable) {
                    }
                }
                sock.close()
                val out = JSObject()
                out.put("ok", true)
                out.put("localIp", localIpv4() ?: "")
                out.put("devices", devices)
                resolveOnMain(call, out)
            } catch (e: Throwable) {
                val out = JSObject()
                out.put("ok", false)
                out.put("message", "Broadlink 검색 실패: " + (e.message ?: e.javaClass.simpleName))
                out.put("devices", devices)
                resolveOnMain(call, out)
            }
        }.start()
    }

    private fun buildDiscoveryPacket(): ByteArray {
        val packet = ByteArray(0x30)
        val now = java.util.Calendar.getInstance()
        val tz = (now.get(java.util.Calendar.ZONE_OFFSET) + now.get(java.util.Calendar.DST_OFFSET)) / 3600000
        if (tz < 0) {
            packet[0x08] = (0xff + tz - 1).toByte(); packet[0x09] = 0xff.toByte()
            packet[0x0a] = 0xff.toByte(); packet[0x0b] = 0xff.toByte()
        } else {
            packet[0x08] = tz.toByte()
        }
        val year = now.get(java.util.Calendar.YEAR)
        packet[0x0c] = (year and 0xFF).toByte()
        packet[0x0d] = ((year shr 8) and 0xFF).toByte()
        packet[0x0e] = now.get(java.util.Calendar.MINUTE).toByte()
        packet[0x0f] = now.get(java.util.Calendar.HOUR_OF_DAY).toByte()
        packet[0x10] = (year % 100).toByte()
        packet[0x11] = (now.get(java.util.Calendar.DAY_OF_WEEK)).toByte()
        packet[0x12] = now.get(java.util.Calendar.DAY_OF_MONTH).toByte()
        packet[0x13] = (now.get(java.util.Calendar.MONTH) + 1).toByte()
        val ip = localIpv4()
        if (!ip.isNullOrEmpty()) {
            val parts = ip.split(".")
            if (parts.size == 4) {
                for (i in 0..3) packet[0x18 + i] = (parts[i].toIntOrNull() ?: 0).toByte()
            }
        }
        packet[0x26] = 6
        var checksum = 0xBEAF
        for (b in packet) checksum = (checksum + (b.toInt() and 0xFF)) and 0xFFFF
        packet[0x20] = (checksum and 0xFF).toByte()
        packet[0x21] = ((checksum shr 8) and 0xFF).toByte()
        return packet
    }

    @PluginMethod
    fun broadlinkAuth(call: PluginCall) {
        val ip = (call.getString("ip") ?: "").trim()
        val devtype = call.getInt("devtype") ?: 0
        val macStr = (call.getString("mac") ?: "").trim()
        if (ip.isEmpty()) { rejectOnMain(call, "Broadlink IP 주소를 입력해 주세요"); return }
        Thread {
            try {
                synchronized(ioLock) {
                    blSocket?.close()
                    val sock = DatagramSocket()
                    sock.soTimeout = 3000
                    blSocket = sock
                    blHost = InetAddress.getByName(ip)
                    blPort = call.getInt("port") ?: 80
                    blDevType = devtype
                    blMac = parseMac(macStr)
                    blId = 0
                    blKey = ByteArray(16)
                    blCount = 0
                    blAuthed = false

                    // 인증 요청 (0x65)
                    val payload = ByteArray(0x50)
                    payload[0x04] = 0x00
                    payload[0x1e] = 0x01.toByte()
                    payload[0x2d] = 0x01.toByte()
                    for (i in 0x30 until 0x50) payload[i] = '1'.code.toByte()
                    val resp = sendPacketRaw(0x65, payload)
                    // 응답 헤더 0x38 + 복호화된 페이로드
                    val body = resp.copyOfRange(0x38, resp.size)
                    val dec = aesDecrypt(body)
                    if (dec.size < 0x30) throw IllegalStateException("인증 응답이 올바르지 않습니다")
                    blId = (dec[0x00].toInt() and 0xFF) or ((dec[0x01].toInt() and 0xFF) shl 8) or
                            ((dec[0x02].toInt() and 0xFF) shl 16) or ((dec[0x03].toInt() and 0xFF) shl 24)
                    val newId = dec.copyOfRange(0x04, 0x14)
                    blKey = dec.copyOfRange(0x14, 0x30)
                    // 장치 id 는 인증 응답의 0x04~0x13 값
                    blId = parseId(newId)
                    blAuthed = true
                }
                val out = JSObject()
                out.put("ok", true)
                out.put("id", blId)
                out.put("key", toHex(blKey))
                out.put("message", "Broadlink 허브 인증 완료")
                resolveOnMain(call, out)
            } catch (e: Throwable) {
                val out = JSObject()
                out.put("ok", false)
                out.put("message", "Broadlink 인증 실패: " + (e.message ?: e.javaClass.simpleName))
                resolveOnMain(call, out)
            }
        }.start()
    }

    private fun parseId(b: ByteArray): Int {
        if (b.size < 4) return 0
        return (b[0].toInt() and 0xFF) or ((b[1].toInt() and 0xFF) shl 8) or
                ((b[2].toInt() and 0xFF) shl 16) or ((b[3].toInt() and 0xFF) shl 24)
    }

    private fun parseMac(s: String): ByteArray {
        val clean = s.replace("-", ":").trim()
        if (clean.isEmpty()) return byteArrayOf(0, 0, 0, 0, 0, 0)
        val parts = clean.split(":")
        val out = ByteArray(6)
        for (i in 0 until minOf(6, parts.size)) {
            out[i] = (parts[i].toIntOrNull(16) ?: 0).toByte()
        }
        return out
    }

    private fun toHex(b: ByteArray): String = b.joinToString("") { String.format(Locale.ROOT, "%02x", it) }

    private fun fromHex(s: String): ByteArray {
        val clean = s.replace(" ", "").replace(":", "")
        val out = ByteArray(clean.length / 2)
        for (i in out.indices) {
            out[i] = ((clean[i * 2].digitToIntOrNull(16) ?: 0) * 16 + (clean[i * 2 + 1].digitToIntOrNull(16) ?: 0)).toByte()
        }
        return out
    }

    /** Broadlink 패킷 조립 + 송신 + 응답 수신 */
    private fun sendPacketRaw(cmd: Int, payloadIn: ByteArray, timeoutMs: Int = 4000): ByteArray {
        val sock = blSocket ?: throw IllegalStateException("먼저 Broadlink 허브에 연결해 주세요")
        val host = blHost ?: throw IllegalStateException("먼저 Broadlink 허브에 연결해 주세요")
        blCount = (blCount + 1) and 0xFFFF
        val packet = ByteArray(0x38)
        val magic = byteArrayOf(0x5a, 0xa5.toByte(), 0xaa.toByte(), 0x55, 0x5a, 0xa5.toByte(), 0xaa.toByte(), 0x55)
        System.arraycopy(magic, 0, packet, 0, 8)
        packet[0x24] = (blDevType and 0xFF).toByte()
        packet[0x25] = ((blDevType shr 8) and 0xFF).toByte()
        packet[0x26] = (cmd and 0xFF).toByte()
        packet[0x28] = (blCount and 0xFF).toByte()
        packet[0x29] = ((blCount shr 8) and 0xFF).toByte()
        for (i in 0 until 6) packet[0x2A + i] = blMac[i]
        packet[0x30] = (blId and 0xFF).toByte()
        packet[0x31] = ((blId shr 8) and 0xFF).toByte()
        packet[0x32] = ((blId shr 16) and 0xFF).toByte()
        packet[0x33] = ((blId shr 24) and 0xFF).toByte()

        var checksum = 0xBEAF
        for (b in payloadIn) checksum = (checksum + (b.toInt() and 0xFF)) and 0xFFFF
        packet[0x34] = (checksum and 0xFF).toByte()
        packet[0x35] = ((checksum shr 8) and 0xFF).toByte()

        val pad = (16 - (payloadIn.size % 16)) % 16
        val padded = payloadIn.copyOf(payloadIn.size + pad)
        val enc = aesEncrypt(padded)
        val outPkt = packet + enc

        var checksum2 = 0xBEAF
        for (b in outPkt) checksum2 = (checksum2 + (b.toInt() and 0xFF)) and 0xFFFF
        outPkt[0x20] = (checksum2 and 0xFF).toByte()
        outPkt[0x21] = ((checksum2 shr 8) and 0xFF).toByte()

        sock.soTimeout = timeoutMs
        sock.send(DatagramPacket(outPkt, outPkt.size, host, blPort))
        val buf = ByteArray(2048)
        val resp = DatagramPacket(buf, buf.size)
        sock.receive(resp)
        return resp.data.copyOf(resp.length)
    }

    private fun aesKey(): ByteArray {
        val key = blKey
        if (key.size == 16) return key
        val md = java.security.MessageDigest.getInstance("MD5")
        md.update(key)
        md.update(byteArrayOf((blCount and 0xFF).toByte(), ((blCount shr 8) and 0xFF).toByte()))
        md.update(ByteArray(16) { 0x09 })
        return md.digest()
    }

    private fun aesEncrypt(data: ByteArray): ByteArray {
        val cipher = Cipher.getInstance("AES/CBC/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(aesKey(), "AES"), IvParameterSpec(ByteArray(16)))
        return cipher.doFinal(data)
    }

    private fun aesDecrypt(data: ByteArray): ByteArray {
        val trimmed = if (data.size % 16 == 0) data else data.copyOf(data.size - (data.size % 16))
        if (trimmed.isEmpty()) return ByteArray(0)
        val cipher = Cipher.getInstance("AES/CBC/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(aesKey(), "AES"), IvParameterSpec(ByteArray(16)))
        return cipher.doFinal(trimmed)
    }

    @PluginMethod
    fun broadlinkSend(call: PluginCall) {
        val codeHex = (call.getString("code") ?: "").replace(" ", "")
        if (codeHex.length < 8) { rejectOnMain(call, "보낼 IR 코드가 없습니다"); return }
        Thread {
            try {
                synchronized(ioLock) {
                    if (!blAuthed) throw IllegalStateException("먼저 허브 인증을 해 주세요")
                    val code = fromHex(codeHex)
                    val payload = ByteArray(4 + code.size)
                    payload[0] = 0x02
                    System.arraycopy(code, 0, payload, 4, code.size)
                    sendPacketRaw(0x6A, payload)
                }
                val out = JSObject(); out.put("ok", true); out.put("message", "IR 코드를 보냈습니다")
                resolveOnMain(call, out)
            } catch (e: Throwable) {
                val out = JSObject(); out.put("ok", false); out.put("message", "IR 송신 실패: " + (e.message ?: e.javaClass.simpleName))
                resolveOnMain(call, out)
            }
        }.start()
    }

    @PluginMethod
    fun broadlinkLearn(call: PluginCall) {
        val timeoutMs = call.getInt("timeoutMs") ?: 15000
        Thread {
            try {
                synchronized(ioLock) {
                    if (!blAuthed) throw IllegalStateException("먼저 허브 인증을 해 주세요")
                    val start = ByteArray(4)
                    start[0] = 0x03
                    sendPacketRaw(0x6A, start, 3000)
                    val deadline = System.currentTimeMillis() + timeoutMs
                    var learned: ByteArray? = null
                    val sock = blSocket ?: throw IllegalStateException("연결이 끊겼습니다")
                    val buf = ByteArray(2048)
                    while (System.currentTimeMillis() < deadline) {
                        try {
                            sock.soTimeout = 1000
                            val resp = DatagramPacket(buf, buf.size)
                            sock.receive(resp)
                            val data = resp.data.copyOf(resp.length)
                            if (data.size <= 0x38) continue
                            val dec = aesDecrypt(data.copyOfRange(0x38, data.size))
                            if (dec.isNotEmpty() && dec[0].toInt() == 0x04) {
                                var end = dec.size
                                while (end > 4 && dec[end - 1].toInt() == 0) end--
                                learned = dec.copyOfRange(4, end)
                                break
                            }
                        } catch (_: SocketTimeoutException) {
                        }
                    }
                    if (learned == null) throw IllegalStateException("학습된 IR 신호가 없습니다 (리모컨을 허브 정면 10cm 안쪽으로 향해 눌러 주세요)")
                    val hex = toHex(learned)
                    val out = JSObject()
                    out.put("ok", true)
                    out.put("code", hex)
                    out.put("message", "IR 학습 완료 (" + (learned.size) + "바이트)")
                    resolveOnMain(call, out)
                }
            } catch (e: Throwable) {
                val out = JSObject(); out.put("ok", false); out.put("message", "IR 학습 실패: " + (e.message ?: e.javaClass.simpleName))
                resolveOnMain(call, out)
            }
        }.start()
    }

    /* =======================================================================
       5) USB 웹캠 / USB 마이크 장치 상태 (안드로이드 박스)
       ======================================================================= */

    @PluginMethod
    fun mediaDevices(call: PluginCall) {
        try {
            val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val inputs = JSArray()
            val outputs = JSArray()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                for (d in am.getDevices(AudioManager.GET_DEVICES_INPUTS)) {
                    inputs.put(describeAudio(d))
                }
                for (d in am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                    outputs.put(describeAudio(d))
                }
            }
            val out = JSObject()
            out.put("ok", true)
            out.put("inputs", inputs)
            out.put("outputs", outputs)
            out.put("hasUsbMic", hasUsbInput(am))
            out.put("hasBuiltInMic", hasBuiltInMic(am))
            resolveOnMain(call, out)
        } catch (e: Throwable) {
            val out = JSObject(); out.put("ok", false); out.put("message", e.message ?: "장치 조회 실패")
            resolveOnMain(call, out)
        }
    }

    private fun describeAudio(d: AudioDeviceInfo): JSONObject {
        val o = JSONObject()
        o.put("id", d.id)
        o.put("type", d.type)
        o.put("typeName", audioTypeName(d.type))
        o.put("name", d.productName?.toString() ?: "")
        o.put("usb", d.type == AudioDeviceInfo.TYPE_USB_DEVICE || d.type == AudioDeviceInfo.TYPE_USB_HEADSET ||
                d.type == AudioDeviceInfo.TYPE_USB_ACCESSORY)
        return o
    }

    private fun audioTypeName(t: Int): String {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return "unknown"
        return when (t) {
            AudioDeviceInfo.TYPE_BUILTIN_MIC -> "내장 마이크"
            AudioDeviceInfo.TYPE_BUILTIN_SPEAKER -> "내장 스피커"
            AudioDeviceInfo.TYPE_USB_DEVICE -> "USB 오디오"
            AudioDeviceInfo.TYPE_USB_HEADSET -> "USB 헤드셋"
            AudioDeviceInfo.TYPE_USB_ACCESSORY -> "USB 액세서리"
            AudioDeviceInfo.TYPE_WIRED_HEADSET -> "유선 헤드셋"
            AudioDeviceInfo.TYPE_HDMI -> "HDMI"
            AudioDeviceInfo.TYPE_BLUETOOTH_A2DP -> "블루투스"
            else -> "기타(" + t + ")"
        }
    }

    private fun hasUsbInput(am: AudioManager): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return false
        return am.getDevices(AudioManager.GET_DEVICES_INPUTS).any {
            it.type == AudioDeviceInfo.TYPE_USB_DEVICE || it.type == AudioDeviceInfo.TYPE_USB_HEADSET
        }
    }

    private fun hasBuiltInMic(am: AudioManager): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true
        return am.getDevices(AudioManager.GET_DEVICES_INPUTS).any { it.type == AudioDeviceInfo.TYPE_BUILTIN_MIC }
    }

    override fun handleOnDestroy() {
        try { samsungWs?.close() } catch (_: Throwable) {}
        try { lgWs?.close() } catch (_: Throwable) {}
        try { blSocket?.close() } catch (_: Throwable) {}
        super.handleOnDestroy()
    }

    /* =======================================================================
       최소 WebSocket 클라이언트 (RFC6455 text frame) — 라이브러리 없이 구현
       ======================================================================= */
    private class MiniWs(private val url: String, private val insecure: Boolean) {
        var onText: ((String) -> Unit)? = null
        var onClosed: (() -> Unit)? = null
        @Volatile var isOpen: Boolean = false
            private set
        private var socket: Socket? = null
        private var out: OutputStream? = null
        private var reader: Thread? = null
        private val rnd = SecureRandom()

        fun connect(timeoutMs: Int) {
            val u = URI(url)
            val tls = u.scheme == "wss"
            val host = u.host ?: throw IllegalArgumentException("주소가 올바르지 않습니다: $url")
            val port = if (u.port > 0) u.port else if (tls) 443 else 80
            val path = ((u.rawPath ?: "/") + (if (u.rawQuery != null) "?" + u.rawQuery else ""))

            val s: Socket = if (tls) {
                val f = if (insecure) insecureFactory() else SSLSocketFactory.getDefault() as SSLSocketFactory
                (f.createSocket() as SSLSocket).also { it.connect(InetSocketAddress(host, port), timeoutMs); it.startHandshake() }
            } else {
                Socket().also { it.connect(InetSocketAddress(host, port), timeoutMs) }
            }
            s.soTimeout = 0
            socket = s
            out = s.getOutputStream()
            val key = base64Bytes(ByteArray(16).also { rnd.nextBytes(it) })
            val req = ("GET $path HTTP/1.1\r\n" +
                    "Host: $host:$port\r\n" +
                    "Upgrade: websocket\r\n" +
                    "Connection: Upgrade\r\n" +
                    "Sec-WebSocket-Key: $key\r\n" +
                    "Sec-WebSocket-Version: 13\r\n" +
                    "User-Agent: MaeumOnTvRemote/3.1\r\n\r\n")
            out!!.write(req.toByteArray(Charsets.UTF_8))
            out!!.flush()

            val ins = BufferedInputStream(s.getInputStream())
            val header = StringBuilder()
            var last4 = 0
            while (true) {
                val b = ins.read()
                if (b < 0) throw IllegalStateException("TV가 연결을 닫았습니다")
                header.append(b.toChar())
                last4 = (last4 shl 8) or (b and 0xFF)
                if (last4 == 0x0D0A0D0A) break
                if (header.length > 16384) throw IllegalStateException("WebSocket 응답이 너무 큽니다")
            }
            val head = header.toString()
            if (!head.startsWith("HTTP/1.1 101") && !head.startsWith("HTTP/1.0 101")) {
                throw IllegalStateException("WebSocket 연결 거부: " + head.lineSequence().firstOrNull().orEmpty())
            }
            isOpen = true
            val t = Thread {
                try {
                    readLoop(ins)
                } catch (_: Throwable) {
                } finally {
                    isOpen = false
                    try { onClosed?.invoke() } catch (_: Throwable) {}
                }
            }
            t.isDaemon = true
            t.start()
            reader = t
        }

        private fun readLoop(ins: InputStream) {
            val h = ByteArray(2)
            while (isOpen) {
                if (!readFully(ins, h, 2)) break
                val opcode = h[0].toInt() and 0x0F
                val masked = (h[1].toInt() and 0x80) != 0
                var len = (h[1].toInt() and 0x7F).toLong()
                if (len == 126L) {
                    val b = ByteArray(2); if (!readFully(ins, b, 2)) break
                    len = (((b[0].toInt() and 0xFF) shl 8) or (b[1].toInt() and 0xFF)).toLong()
                } else if (len == 127L) {
                    val b = ByteArray(8); if (!readFully(ins, b, 8)) break
                    len = 0
                    for (i in 0 until 8) len = (len shl 8) or (b[i].toLong() and 0xFF)
                }
                val mask = if (masked) ByteArray(4).also { if (!readFully(ins, it, 4)) return } else null
                if (len > 8_000_000L) break
                val payload = ByteArray(len.toInt())
                if (len > 0 && !readFully(ins, payload, len.toInt())) break
                if (mask != null) for (i in payload.indices) payload[i] = (payload[i].toInt() xor mask[i % 4].toInt()).toByte()
                when (opcode) {
                    0x1 -> try { onText?.invoke(String(payload, Charsets.UTF_8)) } catch (_: Throwable) {}
                    0x8 -> { close(); break }
                    0x9 -> try { writeFrame(0xA, payload) } catch (_: Throwable) {}
                    else -> {}
                }
            }
        }

        private fun readFully(ins: InputStream, buf: ByteArray, len: Int): Boolean {
            var off = 0
            while (off < len) {
                val n = ins.read(buf, off, len - off)
                if (n <= 0) return false
                off += n
            }
            return true
        }

        @Synchronized
        fun sendText(text: String) {
            if (!isOpen) throw IllegalStateException("TV가 연결되어 있지 않습니다")
            writeFrame(0x1, text.toByteArray(Charsets.UTF_8))
        }

        @Synchronized
        private fun writeFrame(opcode: Int, payload: ByteArray) {
            val o = out ?: throw IllegalStateException("연결이 끊겼습니다")
            val head = ArrayList<Byte>()
            head.add((0x80 or opcode).toByte())
            val mask = ByteArray(4).also { rnd.nextBytes(it) }
            when {
                payload.size < 126 -> head.add((0x80 or payload.size).toByte())
                payload.size < 65536 -> {
                    head.add((0x80 or 126).toByte())
                    head.add(((payload.size shr 8) and 0xFF).toByte())
                    head.add((payload.size and 0xFF).toByte())
                }
                else -> {
                    head.add((0x80 or 127).toByte())
                    for (i in 7 downTo 0) head.add(((payload.size.toLong() shr (8 * i)) and 0xFF).toByte())
                }
            }
            for (m in mask) head.add(m)
            val masked = ByteArray(payload.size)
            for (i in payload.indices) masked[i] = (payload[i].toInt() xor mask[i % 4].toInt()).toByte()
            o.write(head.toByteArray())
            o.write(masked)
            o.flush()
        }

        fun close() {
            isOpen = false
            try { writeFrame(0x8, ByteArray(0)) } catch (_: Throwable) {}
            try { socket?.close() } catch (_: Throwable) {}
        }

        companion object {
            private val rndStatic = SecureRandom()
            fun base64Bytes(b: ByteArray): String {
                return android.util.Base64.encodeToString(b, android.util.Base64.NO_WRAP)
            }
            private fun insecureFactory(): SSLSocketFactory {
                val tm = object : X509TrustManager {
                    override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) {}
                    override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) {}
                    override fun getAcceptedIssuers(): Array<X509Certificate> = arrayOf()
                }
                val ctx = SSLContext.getInstance("TLS")
                ctx.init(null, arrayOf<TrustManager>(tm), SecureRandom())
                return ctx.socketFactory
            }
        }
    }
}

/** UTF-8 → Base64 (삼성 TV name 파라미터) */
private fun base64(s: String): String =
    java.net.URLEncoder.encode(android.util.Base64.encodeToString(s.toByteArray(Charsets.UTF_8), android.util.Base64.NO_WRAP), "UTF-8")
