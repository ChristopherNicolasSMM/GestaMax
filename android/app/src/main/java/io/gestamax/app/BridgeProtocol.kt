package io.gestamax.app

import org.json.JSONObject
import org.json.JSONTokener

/** Envelope fechado: acesso somente a operações conhecidas, nunca credenciais ou HTTP arbitrário. */
class BridgeProtocol(
    private val appVersion: String,
    private val real: ((String, JSONObject) -> JSONObject)? = null,
    private val authConfigured: Boolean = false,
    private val setTheme: (String) -> Unit
) {
    companion object {
        const val VERSION = 1
        const val MAX_MESSAGE = 4096
        private val requestId = Regex("[A-Za-z0-9_-]{1,64}")
    }
    private fun failure(id: String?, code: String): JSONObject =
        JSONObject().put("v", VERSION).put("id", id ?: JSONObject.NULL).put("ok", false)
            .put("error", JSONObject().put("code", code))
    private fun success(id: String, result: JSONObject): JSONObject =
        JSONObject().put("v", VERSION).put("id", id).put("ok", true).put("result", result)

    private fun boundedDepth(raw: String): Boolean {
        var depth = 0
        var quote: Char? = null
        var escaped = false
        for (ch in raw) {
            if (quote != null) {
                if (escaped) escaped = false
                else if (ch == '\\') escaped = true
                else if (ch == quote) quote = null
            } else if (ch == '"' || ch == '\'') quote = ch
            else if (ch == '{' || ch == '[') {
                if (++depth > 4) return false
            } else if (ch == '}' || ch == ']') {
                if (--depth < 0) return false
            }
        }
        return depth == 0 && quote == null
    }

    fun handle(raw: String?): String {
        if (raw == null || raw.contains('\u0000') || raw.length > MAX_MESSAGE || raw.toByteArray(Charsets.UTF_8).size > MAX_MESSAGE || !boundedDepth(raw))
            return failure(null, "INVALID_MESSAGE").toString()
        var id: String? = null
        return try {
            val tokenizer = JSONTokener(raw)
            val value = tokenizer.nextValue()
            if (value !is JSONObject || tokenizer.nextClean() != '\u0000')
                return failure(null, "INVALID_MESSAGE").toString()
            val candidate = value.opt("id")
            if (candidate is String && requestId.matches(candidate)) id = candidate
            val validId = id ?: return failure(null, "INVALID_REQUEST").toString()
            if (value.keys().asSequence().toSet() != setOf("v", "id", "method", "params"))
                return failure(validId, "INVALID_REQUEST").toString()
            val version = value.opt("v")
            if (version !is Int || version != VERSION)
                return failure(validId, "UNSUPPORTED_VERSION").toString()
            val method = value.opt("method")
            val params = value.optJSONObject("params")
            if (method !is String || params == null)
                return failure(validId, "INVALID_REQUEST").toString()
            when (method) {
                "app.info" -> {
                    if (params.length() != 0) failure(validId, "INVALID_PARAMS")
                    else success(validId, JSONObject().put("platform", "android")
                        .put("version", appVersion).put("mode", "connected").put("bridgeVersion", VERSION).put("authConfigured",authConfigured))
                }
                "appearance.set" -> {
                    val theme = params.opt("theme")
                    if (params.length() != 1 || theme !is String || theme !in setOf("light", "dark"))
                        failure(validId, "INVALID_PARAMS")
                    else {
                        setTheme(theme)
                        success(validId, JSONObject().put("theme", theme))
                    }
                }
                "auth.open","auth.snapshot","auth.logout","profile.create","workspace.create","invite.create","invite.accept" -> {
                    val fields = when(method) {
                        "profile.create" -> setOf("name")
                        "workspace.create" -> setOf("name","kind")
                        "invite.create" -> setOf("workspace","email")
                        "invite.accept" -> setOf("invite")
                        else -> emptySet()
                    }
                    if (params.keys().asSequence().toSet()!=fields || fields.any { params.opt(it) !is String })
                        failure(validId,"INVALID_PARAMS")
                    else if (!authConfigured || real==null) failure(validId,"DEV_NOT_CONFIGURED")
                    else success(validId,real.invoke(method,params))
                }
                else -> if (method in AccessContract.fields) {
                    if (!AccessContract.validEnvelope(method,params)) failure(validId,"INVALID_PARAMS")
                    else if (!authConfigured || real==null) failure(validId,"DEV_NOT_CONFIGURED")
                    else success(validId,real.invoke(method,params))
                } else failure(validId, "METHOD_NOT_ALLOWED")
            }.toString()
        } catch (e: AuthFailure) {
            failure(id,e.code).toString()
        } catch (_: org.json.JSONException) {
            failure(id, "INVALID_MESSAGE").toString()
        } catch (_: Exception) {
            failure(id, "INTERNAL_ERROR").toString()
        }
    }
}
