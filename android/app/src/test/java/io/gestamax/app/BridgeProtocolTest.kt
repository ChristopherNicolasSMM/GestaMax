package io.gestamax.app

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class BridgeProtocolTest {
    private var theme: String? = null
    private val bridge = BridgeProtocol("test") { theme = it }
    private fun request(method: String, params: JSONObject = JSONObject(), version: Any = 1): String =
        JSONObject().put("v", version).put("id", "test-1").put("method", method).put("params", params).toString()
    private fun reply(raw: String?): JSONObject = JSONObject(bridge.handle(raw))
    private fun code(raw: String?): String = reply(raw).getJSONObject("error").getString("code")
    @Test fun appInfoReturnsOnlyPublicFields() {
        val response = reply(request("app.info"))
        assertTrue(response.getBoolean("ok"))
        assertEquals("test-1", response.getString("id"))
        assertEquals(setOf("platform","version","mode","bridgeVersion","authConfigured"), response.getJSONObject("result").keys().asSequence().toSet())
    }
    @Test fun themeOnlyAcceptsResolvedTheme() {
        assertTrue(reply(request("appearance.set", JSONObject().put("theme","dark"))).getBoolean("ok"))
        assertEquals("dark", theme)
        assertEquals("INVALID_PARAMS", code(request("appearance.set", JSONObject().put("theme","system"))))
        assertEquals("INVALID_PARAMS", code(request("appearance.set", JSONObject().put("theme","light").put("extra",true))))
        assertEquals("dark", theme)
    }
    @Test fun rejectsMethodsAndVersion() {
        assertEquals("METHOD_NOT_ALLOWED", code(request("finance.write")))
        assertEquals("UNSUPPORTED_VERSION", code(request("app.info", version="1")))
        assertEquals("UNSUPPORTED_VERSION", code(request("app.info", version=2)))
        assertEquals("INVALID_PARAMS", code(request("app.info", JSONObject().put("password","demo"))))
        assertNull(theme)
    }
    @Test fun rejectsMalformedAndOversizedRequests() {
        for(raw in listOf(null, "not json", "[]", "x".repeat(4097), request("app.info")+" trailing", request("app.info")+"\u0000", "[".repeat(100)+"]".repeat(100)))
            assertEquals("INVALID_MESSAGE", code(raw))
        assertEquals("INVALID_REQUEST", code("""{"v":1,"id":"bad id","method":"app.info","params":{}}"""))
        assertEquals("INVALID_REQUEST", code("""{"v":1,"id":"test","method":"app.info","params":{},"extra":true}"""))
    }
    @Test fun masksInternalError() {
        val response=JSONObject(BridgeProtocol("test") { error("private diagnostic") }.handle(request("appearance.set",JSONObject().put("theme","light"))))
        assertEquals("INTERNAL_ERROR",response.getJSONObject("error").getString("code"))
        assertFalse(response.toString().contains("private diagnostic"))
    }
    @Test fun realBridgeDoesNotAcceptCredentialsOrUnknownFields() {
        val enabled=BridgeProtocol("test",{ method,_ -> JSONObject().put("method",method) },true) {}
        val malformed=JSONObject(enabled.handle(request("auth.open",JSONObject().put("password","fake"))))
        assertEquals("INVALID_PARAMS",malformed.getJSONObject("error").getString("code"))
        val wrong=JSONObject(enabled.handle(request("workspace.create",JSONObject().put("name","A").put("kind","family").put("token","fake"))))
        assertEquals("INVALID_PARAMS",wrong.getJSONObject("error").getString("code"))
        assertEquals("auth.snapshot",JSONObject(enabled.handle(request("auth.snapshot"))).getJSONObject("result").getString("method"))
        assertEquals("DEV_NOT_CONFIGURED",code(request("auth.open")))
    }
}
