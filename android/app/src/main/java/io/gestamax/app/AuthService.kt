package io.gestamax.app

import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import java.net.URI
import java.net.URL
import java.net.URLDecoder
import javax.net.ssl.HttpsURLConnection

/** Somente chamadas de rotas fixas; a bridge nunca recebe URLs, headers ou tokens. */
internal class AuthFailure(val code: String) : Exception(code)
internal interface RefreshStore {
    fun read(): String?
    fun save(value: String)
    fun clear()
}
internal interface DevTransport {
    fun call(path: String, method: String = "GET", token: String? = null, body: JSONObject? = null): Any?
}
internal class SupabaseTransport(private val publishableKey: String) : DevTransport {
    companion object {
        const val HOST = "qnfqtbapuzvdvjofoypw.supabase.co"
        const val BASE = "https://$HOST"
        private val routes = setOf(
            "/auth/v1/token?grant_type=password", "/auth/v1/token?grant_type=refresh_token",
            "/auth/v1/signup", "/auth/v1/recover", "/auth/v1/verify", "/auth/v1/user",
            "/auth/v1/logout?scope=local",
            "/rest/v1/profiles?select=id,display_name", "/rest/v1/profiles",
            "/rest/v1/workspaces?select=id,name,kind&order=name",
            
            "/rest/v1/rpc/create_workspace", "/rest/v1/rpc/my_invites",
            "/rest/v1/rpc/invite_member", "/rest/v1/rpc/accept_invite",
            "/rest/v1/rpc/cancel_invite", "/rest/v1/rpc/admin_roster", "/rest/v1/rpc/admin_pending_invites",
            "/rest/v1/rpc/grant_targets", "/rest/v1/rpc/my_account_permissions", "/rest/v1/rpc/manage_access", "/rest/v1/rpc/read_access_audit"
        )
    }
    val configured get() = publishableKey.matches(Regex("sb_publishable_[A-Za-z0-9_-]{10,200}"))
    override fun call(path: String, method: String, token: String?, body: JSONObject?): Any? {
        if (!configured) throw AuthFailure("DEV_NOT_CONFIGURED")
        if ((path !in routes && !AccessContract.allowedPath(path,method) && !Regex("/rest/v1/members[?]select=workspace_id,role,profile_id&status=eq[.]active&profile_id=eq[.][0-9a-fA-F-]{36}").matches(path)) || method !in setOf("GET", "POST", "PUT", "PATCH") || (method=="PATCH" && !AccessContract.allowedPath(path,method))) throw AuthFailure("METHOD_NOT_ALLOWED")
        val connection = URL(BASE + path).openConnection() as HttpsURLConnection
        try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 10000
            connection.readTimeout = 10000
            connection.requestMethod = method
            connection.setRequestProperty("apikey", publishableKey)
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("Cache-Control", "no-store")
            token?.let { connection.setRequestProperty("Authorization", "Bearer $it") }
            body?.let {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.outputStream.use { out -> out.write(it.toString().toByteArray(Charsets.UTF_8)) }
            }
            val status = connection.responseCode
            if (status !in 200..299) {
                // Não devolver mensagens do serviço, IDs, e-mails ou payloads de erro.
                when (status) {
                    400, 422 -> throw AuthFailure("REJECTED")
                    401 -> throw AuthFailure("UNAUTHORIZED")
                    403 -> throw AuthFailure("ACCESS_DENIED")
                    409 -> throw AuthFailure("CONFLICT")
                    429 -> throw AuthFailure("RATE_LIMIT")
                    else -> throw AuthFailure("SERVICE_UNAVAILABLE")
                }
            }
            if (status == 204) return null
            val bytes = connection.inputStream.use { stream ->
                val output = java.io.ByteArrayOutputStream()
                val buffer = ByteArray(8192)
                while (true) {
                    val count = stream.read(buffer)
                    if (count == -1) break
                    if (output.size() + count > 512 * 1024) throw AuthFailure("RESPONSE_TOO_LARGE")
                    output.write(buffer, 0, count)
                }
                output.toByteArray()
            }
            return if (bytes.isEmpty()) null else JSONTokener(String(bytes, Charsets.UTF_8)).nextValue()
        } catch (e: AuthFailure) { throw e }
        catch (_: java.io.IOException) { throw AuthFailure("NETWORK_ERROR") }
        catch (_: Exception) { throw AuthFailure("INVALID_RESPONSE") }
        finally { connection.disconnect() }
    }
}

internal object AuthInput {
    private val uuidPattern = Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
    fun uuid(value: String): String = value.takeIf { uuidPattern.matches(it) } ?: throw AuthFailure("INVALID_PARAMS")
    fun name(value: String): String = value.trim().takeIf { it.length in 1..100 && it.none(Char::isISOControl) } ?: throw AuthFailure("INVALID_PARAMS")
    fun email(value: String): String = value.trim().lowercase(java.util.Locale.ROOT)
        .takeIf { it.length in 3..254 && Regex("[^\\s@]+@[^\\s@]+\\.[^\\s@]+").matches(it) } ?: throw AuthFailure("INVALID_EMAIL")
    fun password(value: String, new: Boolean): String =
        value.takeIf { it.length in (if (new) 8 else 1)..128 && '\u0000' !in it } ?: throw AuthFailure("INVALID_PASSWORD")
    fun kind(value: String): String = value.takeIf { it in setOf("personal","family","business","other") } ?: throw AuthFailure("INVALID_PARAMS")
    /** Aceita OTP explícito ou link original do próprio projeto; nunca navega para ele. */
    fun verification(email: String, value: String, recovery: Boolean): JSONObject {
        val code = value.trim()
        val type = if (recovery) "recovery" else "email"
        if (Regex("[0-9]{6}").matches(code)) return JSONObject().put("email", AuthInput.email(email)).put("token", code).put("type", type)
        try {
            val uri = URI(code)
            if (uri.scheme != "https" || uri.rawAuthority != SupabaseTransport.HOST ||
                uri.rawPath != "/auth/v1/verify" || uri.rawFragment != null) throw AuthFailure("INVALID_CODE")
            val entries = uri.rawQuery.orEmpty().split("&").map { it.split("=", limit = 2) }
            if (entries.any { it.size != 2 } || entries.groupBy { it[0] }.any { it.value.size != 1 }) throw AuthFailure("INVALID_CODE")
            val query = entries.associate { it[0] to URLDecoder.decode(it[1], "UTF-8") }
            val linkType = query["type"]
            if (recovery && linkType != "recovery" || !recovery && linkType !in setOf("signup","email")) throw AuthFailure("INVALID_CODE")
            val hash = query["token"]?.takeIf { Regex("[A-Za-z0-9_-]{20,256}").matches(it) } ?: throw AuthFailure("INVALID_CODE")
            return JSONObject().put("token_hash", hash).put("type", if (recovery) "recovery" else "email")
        } catch (_: Exception) { throw AuthFailure("INVALID_CODE") }
    }
}

/** Um único serviço sincronizado por processo; nunca expõe sessão à WebView. */
internal class AuthService(
    private val transport: DevTransport,
    private val store: RefreshStore,
    private val clock: () -> Long = { System.currentTimeMillis() / 1000 }
) {
    private data class Session(val access: String, val refresh: String, val userId: String, val expires: Long)
    private var live: Session? = null
    private fun obj(value: Any?): JSONObject = value as? JSONObject ?: throw AuthFailure("INVALID_RESPONSE")
    private fun arr(value: Any?): JSONArray = value as? JSONArray ?: throw AuthFailure("INVALID_RESPONSE")
    private fun tokenResponse(value: Any?): Session {
        val data = obj(value)
        val access = data.optString("access_token")
        val refresh = data.optString("refresh_token")
        val id = AuthInput.uuid(data.optJSONObject("user")?.optString("id").orEmpty())
        val seconds = data.optLong("expires_in", 0)
        if (data.opt("access_token") !is String || data.opt("refresh_token") !is String || access.isBlank() || refresh.isBlank() || access.length > 16000 || refresh.length > 4096 || seconds !in 1..86400)
            throw AuthFailure("INVALID_RESPONSE")
        return Session(access, refresh, id, clock() + seconds)
    }
    private fun save(session: Session) {
        try { store.save(session.refresh); live = session }
        catch (_: Exception) { live = null; try { store.clear() } catch (_: Exception) {}; throw AuthFailure("SECURE_STORAGE_ERROR") }
    }
    private fun clear() { live = null; store.clear() }
    @Synchronized fun hasSession(): Boolean = live != null || store.read() != null
    private fun current(): Session {
        live?.takeIf { it.expires - clock() > 60 }?.let { return it }
        val refresh = live?.refresh ?: store.read() ?: throw AuthFailure("NO_SESSION")
        try {
            val renewed = tokenResponse(transport.call("/auth/v1/token?grant_type=refresh_token", "POST", body=JSONObject().put("refresh_token", refresh)))
            if (live != null && live?.userId != renewed.userId) { clear(); throw AuthFailure("UNAUTHORIZED") }
            save(renewed)
            return renewed
        } catch (e: AuthFailure) {
            if (e.code in setOf("REJECTED","UNAUTHORIZED","ACCESS_DENIED")) clear()
            throw e
        }
    }
    private fun authorized(path: String, method: String = "GET", body: JSONObject? = null): Any? {
        val session = current()
        try { return transport.call(path, method, session.access, body) }
        catch (e: AuthFailure) { if (e.code == "UNAUTHORIZED") clear(); throw e }
    }
    @Synchronized fun login(email: String, password: String) {
        if (hasSession()) throw AuthFailure("SESSION_EXISTS")
        val data = transport.call("/auth/v1/token?grant_type=password", "POST", body=JSONObject()
            .put("email", AuthInput.email(email)).put("password", AuthInput.password(password,false)))
        save(tokenResponse(data))
    }
    @Synchronized fun register(email: String, password: String): Boolean {
        if (hasSession()) throw AuthFailure("SESSION_EXISTS")
        val data = obj(transport.call("/auth/v1/signup", "POST", body=JSONObject()
            .put("email", AuthInput.email(email)).put("password", AuthInput.password(password,true))))
        if (data.opt("access_token") is String && data.optString("access_token").isNotBlank()) { save(tokenResponse(data)); return true }
        return false
    }
    /** Links de recuperação/hash não incluem o e-mail na verificação remota. Vincular a
     * identidade retornada ao endereço escolhido antes de persistir a sessão ou trocar senha. */
    private fun verificationSession(email: String, value: String, recovery: Boolean): Session {
        val expected = AuthInput.email(email)
        val data = obj(transport.call("/auth/v1/verify","POST",body=AuthInput.verification(expected,value,recovery)))
        val temporary = tokenResponse(data)
        val actual = try { AuthInput.email(data.optJSONObject("user")?.optString("email").orEmpty()) }
                     catch (_: AuthFailure) { null }
        if (actual != expected) {
            // Revoga somente a sessão recém-emitida; não altera senha ou outras sessões.
            try { transport.call("/auth/v1/logout?scope=local","POST",temporary.access) } catch (_: Exception) {}
            throw AuthFailure("VERIFICATION_IDENTITY_MISMATCH")
        }
        return temporary
    }
    @Synchronized fun confirm(email: String, value: String) {
        if (hasSession()) throw AuthFailure("SESSION_EXISTS")
        save(verificationSession(email,value,false))
    }
    @Synchronized fun recover(email: String) {
        if (hasSession()) throw AuthFailure("SESSION_EXISTS")
        transport.call("/auth/v1/recover","POST",body=JSONObject().put("email",AuthInput.email(email)))
    }
    @Synchronized fun reset(email: String, code: String, password: String) {
        if (hasSession()) throw AuthFailure("SESSION_EXISTS")
        val newPassword = AuthInput.password(password,true)
        // A sessão de recuperação não é persistida nem utilizada para acessar o app.
        val temporary = verificationSession(email,code,true)
        try { transport.call("/auth/v1/user","PUT",temporary.access,JSONObject().put("password",newPassword)) }
        finally { try { transport.call("/auth/v1/logout?scope=local","POST",temporary.access) } catch (_: Exception) {} }
    }
    @Synchronized fun logout(): Boolean {
        // Mesmo sem rede, eliminar sessão local; o usuário recebe aviso se revogação remota falhar.
        val hadSession = try { hasSession() } catch (_: AuthFailure) { true }
        val session = try { if (hadSession) current() else null } catch (_: AuthFailure) { null }
        clear()
        if (session == null) return !hadSession
        return try { transport.call("/auth/v1/logout?scope=local","POST",session.access); true } catch (_: Exception) { false }
    }
    @Synchronized fun snapshot(): JSONObject {
        if (!hasSession()) return JSONObject().put("state","signedOut")
        val user = obj(authorized("/auth/v1/user"))
        val id = AuthInput.uuid(user.optString("id"))
        if (id != current().userId || user.optBoolean("is_anonymous") || user.isNull("email_confirmed_at") || user.optString("email_confirmed_at").isBlank()) {
            clear(); throw AuthFailure("UNAUTHORIZED")
        }
        val profiles = arr(authorized("/rest/v1/profiles?select=id,display_name"))
        if (profiles.length() == 0) return JSONObject().put("state","profileRequired")
        val profile = profiles.getJSONObject(0)
        if (profiles.length() != 1 || profile.optString("id") != id) throw AuthFailure("INVALID_RESPONSE")
        val memberRows = arr(authorized("/rest/v1/members?select=workspace_id,role,profile_id&status=eq.active&profile_id=eq.$id"))
        val roles = mutableMapOf<String,String>()
        for (i in 0 until memberRows.length()) {
            val row = memberRows.getJSONObject(i)
            if (row.optString("profile_id") == id) roles[AuthInput.uuid(row.optString("workspace_id"))] = row.optString("role")
        }
        val all = arr(authorized("/rest/v1/workspaces?select=id,name,kind&order=name"))
        val visible = JSONArray()
        for (i in 0 until all.length()) {
            val row = all.getJSONObject(i)
            val workspace = AuthInput.uuid(row.optString("id"))
            val role = roles[workspace]
            if (role in setOf("owner","admin","member")) visible.put(JSONObject().put("id",workspace)
                .put("name",AuthInput.name(row.optString("name"))).put("kind",AuthInput.kind(row.optString("kind"))).put("role",role))
        }
        val inbox = arr(authorized("/rest/v1/rpc/my_invites","POST",JSONObject()))
        val invites = JSONArray()
        for (i in 0 until inbox.length()) {
            val row = inbox.getJSONObject(i)
            invites.put(JSONObject().put("id",AuthInput.uuid(row.optString("id")))
                .put("name",AuthInput.name(row.optString("workspace_name"))).put("expires",row.optString("expires_at").take(64)))
        }
        return JSONObject().put("state","ready").put("displayName",AuthInput.name(profile.optString("display_name")))
            .put("workspaces",visible).put("invites",invites)
    }
    @Synchronized fun createProfile(name: String) {
        authorized("/rest/v1/profiles","POST",JSONObject().put("id",current().userId).put("display_name",AuthInput.name(name)))
    }
    @Synchronized fun createWorkspace(name: String, kind: String): String =
        AuthInput.uuid(authorized("/rest/v1/rpc/create_workspace","POST",JSONObject().put("p_name",AuthInput.name(name)).put("p_kind",AuthInput.kind(kind))) as? String ?: "")
    @Synchronized fun invite(workspace: String, email: String): String =
        AuthInput.uuid(authorized("/rest/v1/rpc/invite_member","POST",JSONObject().put("p_workspace",AuthInput.uuid(workspace)).put("p_email",AuthInput.email(email))) as? String ?: "")
    @Synchronized fun accept(invite: String): String =
        AuthInput.uuid(authorized("/rest/v1/rpc/accept_invite","POST",JSONObject().put("p_invite",AuthInput.uuid(invite))) as? String ?: "")

    // Toda operação usa o JWT atual; RLS/RPC continuam sendo a autoridade.
    @Synchronized fun accessRequest(method: String, params: JSONObject): JSONObject =
        AccessContract.execute(method,params,current().userId) { path, verb, body -> authorized(path,verb,body) }
}
