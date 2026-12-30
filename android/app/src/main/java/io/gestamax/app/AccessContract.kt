package io.gestamax.app

import org.json.JSONArray
import org.json.JSONObject

/** Contrato P05 fechado: campos, filtros e projeções fixos; nenhuma URL vem do WebView. */
internal object AccessContract {
    val fields = mapOf(
        "profile.update" to setOf("name"),
        "invite.cancel" to setOf("workspace","invite"),
        "access.list" to setOf("workspace","account","kind","cursor"),
        "access.change" to setOf("workspace","action","subject","account","member","name","role","active","write","comment","revision")
    )
    fun validEnvelope(method:String,p:JSONObject):Boolean =
        p.keys().asSequence().toSet()==fields[method] && fields.getValue(method).all { p.opt(it) is String && p.getString(it).length<=254 }
    private val uid="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
    private data class Table(val name:String,val columns:String,val sort:String,val account:Boolean=false)
    private val tables=mapOf(
        "groups" to Table("groups","id,name,active,membership_revision","id"),
        "associations" to Table("group_members","group_id,member_id,active","group_id,member_id"),
        "accounts" to Table("account_access_scopes","id,active","id"),
        "direct" to Table("account_user_grants","member_id,can_read,can_write,can_comment,revoked_at","member_id",true),
        "inherited" to Table("account_group_grants","group_id,approved_membership_revision,can_read,can_write,can_comment,revoked_at","group_id",true)
    )
    fun allowedPath(path:String,method:String):Boolean {
        if(method=="PATCH") return Regex("/rest/v1/profiles[?]id=eq[.]$uid").matches(path)
        return method=="GET" && tables.values.any { t ->
            val prefix="/rest/v1/${t.name}?select=${t.columns}&workspace_id=eq."
            val tail=(if(t.account) "&account_id=eq[.]$uid" else "")+
                (if(t.name=="account_access_scopes") "&active=eq[.]true" else "")+
                Regex.escape("&order=${t.sort}&limit=50&offset=")+"[0-9]{1,6}"
            Regex(Regex.escape(prefix)+uid+tail).matches(path)
        }
    }
    private fun invalid():Nothing=throw AuthFailure("INVALID_PARAMS")
    private fun flag(s:String):Boolean=when(s){"true"->true;"false"->false;else->invalid()}
    private fun revision(s:String):Long=s.toLongOrNull()?.takeIf{it in 1..9007199254740991L}?:invalid()
    private fun obj(vararg values:Pair<String,Any>):JSONObject=JSONObject().apply{values.forEach{put(it.first,it.second)}}
    private fun list(value:Any?):JSONArray=value as? JSONArray?:throw AuthFailure("INVALID_RESPONSE")
    // Remove campos não previstos também da resposta, mesmo se o servidor devolver outros.
    private fun projected(rows:JSONArray,columns:List<String>):JSONArray=JSONArray().apply {
        for(i in 0 until rows.length()) {
            val r=rows.getJSONObject(i)
            put(JSONObject().apply{ columns.forEach { key ->
                if(!r.has(key)) throw AuthFailure("INVALID_RESPONSE")
                put(key,r.get(key))
            }})
        }
    }
    fun execute(method:String,p:JSONObject,userId:String,call:(String,String,JSONObject?)->Any?):JSONObject {
        if(method !in fields || !validEnvelope(method,p)) invalid()
        fun v(k:String)=p.getString(k)
        fun rpc(name:String,body:JSONObject)=call("/rest/v1/rpc/$name","POST",body)
        if(method=="profile.update") {
            call("/rest/v1/profiles?id=eq.${AuthInput.uuid(userId)}","PATCH",obj("display_name" to AuthInput.name(v("name"))))
            return obj("updated" to true)
        }
        val workspace=AuthInput.uuid(v("workspace"))
        if(method=="invite.cancel") {
            if(rpc("cancel_invite",obj("p_workspace" to workspace,"p_invite" to AuthInput.uuid(v("invite"))))!=true) throw AuthFailure("REJECTED")
            return obj("updated" to true)
        }
        if(method=="access.change") {
            val action=v("action")
            val required=when(action){
                "member_role"->setOf("subject","role")
                "member_revoke"->setOf("subject")
                "group_create"->setOf("name")
                "group_state"->setOf("subject","active")
                "group_member"->setOf("subject","member","active")
                "grant_user"->setOf("subject","account","write","comment")
                "grant_group"->setOf("subject","account","write","comment","revision")
                "revoke_user","revoke_group"->setOf("subject","account")
                else->invalid()
            }
            if((fields.getValue(method)-setOf("workspace","action")).any{(v(it).isNotEmpty())!=(it in required)}) invalid()
            val body=obj("p_workspace" to workspace,"p_action" to action)
            required.forEach{k->body.put("p_$k",when(k){
                "subject","account","member"->AuthInput.uuid(v(k))
                "name"->AuthInput.name(v(k))
                "role"->v(k).takeIf{it in setOf("admin","member")}?:invalid()
                "active","write","comment"->flag(v(k))
                "revision"->revision(v(k))
                else->invalid()
            })}
            if(action.startsWith("grant_"))body.put("p_read",true)
            return obj("id" to AuthInput.uuid(rpc("manage_access",body) as? String?:""))
        }
        val kind=v("kind");val cursor=v("cursor");val account=v("account")
        val table=tables[kind]
        if(table!=null){
            if(table.account!=(account.isNotEmpty()))invalid()
            val offset=if(cursor.isEmpty())0 else cursor.toIntOrNull()?.takeIf{it in 0..999950 && it%50==0}?:invalid()
            val path="/rest/v1/${table.name}?select=${table.columns}&workspace_id=eq.$workspace"+
                (if(table.account)"&account_id=eq.${AuthInput.uuid(account)}" else "")+
                (if(kind=="accounts")"&active=eq.true" else "")+"&order=${table.sort}&limit=50&offset=$offset"
            val rows=projected(list(call(path,"GET",null)),table.columns.split(","))
            return obj("rows" to rows,"next" to if(rows.length()==50 && offset<999950)(offset+50).toString() else "")
        }
        val body=obj("p_workspace" to workspace)
        val spec=when(kind){
            "members"->Triple("admin_roster","member_id,display_name,member_role,member_status","member_id")
            "invites"->Triple("admin_pending_invites","invite_id,invited_email,expires_at","invite_id")
            "targets_user","targets_group"->{
                body.put("p_account",AuthInput.uuid(account)).put("p_kind",if(kind=="targets_user")"member" else "group")
                Triple("grant_targets","subject_id,display_name,group_revision","subject_id")
            }
            "effective"->{
                if(cursor.isNotEmpty())invalid()
                body.put("p_account",AuthInput.uuid(account))
                val rows=projected(list(rpc("my_account_permissions",body)),listOf("can_read","can_write","can_comment","is_holder","is_admin"))
                return obj("rows" to rows,"next" to "")
            }
            "audit"->Triple("read_access_audit","id,action,subject_id,account_id,occurred_at","id")
            else->invalid()
        }
        if(!kind.startsWith("targets_") && account.isNotEmpty())invalid()
        body.put("p_limit",50)
        if(cursor.isNotEmpty()) {
            if(kind=="audit")body.put("p_before",revision(cursor)) else body.put("p_after",AuthInput.uuid(cursor))
        }
        val rows=projected(list(rpc(spec.first,body)),spec.second.split(","))
        return obj("rows" to rows,"next" to if(rows.length()==50)rows.getJSONObject(49).get(spec.third).toString() else "")
    }
}
