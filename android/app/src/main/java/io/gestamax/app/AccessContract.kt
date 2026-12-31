package io.gestamax.app

import org.json.JSONArray
import org.json.JSONObject

/** Contrato P05 fechado: campos, filtros e projeções fixos; nenhuma URL vem do WebView. */
internal object AccessContract {
    val fields = mapOf(
        "profile.update" to setOf("name"),
        "invite.cancel" to setOf("workspace","invite"),
        "access.list" to setOf("workspace","account","kind","cursor"),
        "finance.entry.comment" to setOf("workspace","entry","id","body"),
        "finance.entry.event" to setOf("workspace","entry","id","revision","action","principal","interest","discount","date","reversal","reason"),
        "finance.installment.create" to setOf("workspace","id","kind","name","cents","source","destination","category","anchor","dueOffset","unit","step","endCount","note"),
        "finance.series.change" to setOf("workspace","series","id","revision","action","from","name","cents","dueOffset"),
        "finance.series.create" to setOf("workspace","id","kind","name","cents","source","destination","category","anchor","dueOffset","unit","step","endDate","endCount","note"),
        "finance.series.generate" to setOf("workspace","id","through"),
        "finance.entry.save" to setOf("workspace","id","revision","kind","name","cents","source","destination","category","competence","due","note"),
        "finance.account.create" to setOf("workspace","holder","name","kind","cents","date","institution","note","closing","due","limit"),
        "finance.card.update" to setOf("workspace","account","revision","closing","due","limit"),
        "finance.account.update" to setOf("workspace","account","revision","name","institution","note","archived"),
        "finance.category.create" to setOf("workspace","parent","direction","name","description","bucket","date"),
        "finance.category.version" to setOf("workspace","category","previous","name","description","bucket","date","enabled"),
        "access.change" to setOf("workspace","action","subject","account","member","name","role","active","write","comment","revision")
    )
    fun validEnvelope(method:String,p:JSONObject):Boolean =
        p.keys().asSequence().toSet()==fields[method] && fields.getValue(method).all { p.opt(it) is String && p.getString(it).length<=254 }
    private val uid="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
    private data class Table(val name:String,val columns:String,val sort:String,val account:Boolean=false)
    private val tables=mapOf(
        "financial_accounts" to Table("accounts","id,name,institution,kind,currency_code,opening_cents,opening_date,note,archived_at,revision","id"),
        "credit_cards" to Table("credit_cards","account_id,closing_day,due_day,credit_limit_cents","account_id"),
        "categories" to Table("categories","id,parent_id,direction","id"),
        "category_versions" to Table("category_versions","id,category_id,direction,name,description,dre_bucket,valid_from,valid_until,enabled","id"),
        "groups" to Table("groups","id,name,active,membership_revision","id"),
        "associations" to Table("group_members","group_id,member_id,active","group_id,member_id"),
        "accounts" to Table("account_access_scopes","id,active","id"),
        "direct" to Table("account_user_grants","member_id,can_read,can_write,can_comment,revoked_at","member_id",true),
        "inherited" to Table("account_group_grants","group_id,approved_membership_revision,can_read,can_write,can_comment,revoked_at","group_id",true)
    )
    private val financeRpcs = setOf("create_financial_account","update_financial_account","update_card_configuration","create_category","version_category","save_entry","list_entries","apply_entry_event","account_balances","entry_amounts","list_entry_events","add_entry_comment","list_entry_comments","list_financial_audit","account_statement","month_summary","create_recurring","generate_recurring","list_recurring","create_installment","change_series","list_series_v2","series_occurrences","calendar_events","report_rows").map{"/rest/v1/rpc/$it"}.toSet()
    fun allowedPath(path:String,method:String):Boolean {
        if(method=="POST" && path in financeRpcs)return true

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
    private fun cents(s:String):Long=s.toLongOrNull()?.takeIf{it in -9007199254740991L..9007199254740991L}?:invalid()
    private fun date(s:String):String=try {
        java.time.LocalDate.parse(s).takeIf{it.year in 1900..9999&&it.toString()==s}?.toString()?:invalid()
    }catch(_:java.time.format.DateTimeParseException){invalid()}
    private fun day(s:String):Int=s.toIntOrNull()?.takeIf{it in 1..31}?:invalid()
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
        if(method=="finance.series.generate"){
            val body=obj("p_workspace" to workspace,"p_series" to AuthInput.uuid(v("id")),"p_through" to if(v("through").isEmpty())JSONObject.NULL else date(v("through")))
            val made=rpc("generate_recurring",body) as? Number?:throw AuthFailure("INVALID_RESPONSE")
            if(made.toInt() !in 0..400 || made.toDouble()!=made.toInt().toDouble())throw AuthFailure("INVALID_RESPONSE")
            return obj("generated" to made.toInt())
        }
        if(method.startsWith("finance.")){
            val body=obj("p_workspace" to workspace)
            if(method!="finance.card.update" && method!="finance.entry.save" && method!="finance.entry.event" && method!="finance.entry.comment" && method!="finance.series.create" && method!="finance.installment.create" && method!="finance.series.change") body.put("p_name",AuthInput.name(v("name")))
            val endpoint=when(method){
                "finance.entry.comment"->{
                    if(v("body").trim().isEmpty())invalid()
                    body.put("p_entry",AuthInput.uuid(v("entry"))).put("p_id",AuthInput.uuid(v("id"))).put("p_body",v("body"))
                    "add_entry_comment"
                }
                "finance.entry.event"->{
                    val action=v("action").takeIf{it in setOf("settle","reverse","cancel")}?:invalid()
                    val principal=cents(v("principal")).takeIf{it>=0}?:invalid()
                    val interest=cents(v("interest")).takeIf{it>=0}?:invalid()
                    val discount=cents(v("discount")).takeIf{it>=0}?:invalid()
                    if(action=="settle"&&(principal==0L||v("reversal").isNotEmpty()))invalid()
                    if(action!="settle"&&(principal!=0L||interest!=0L||discount!=0L||v("reason").isBlank()))invalid()
                    if((action=="reverse")!=(v("reversal").isNotEmpty()))invalid()
                    body.put("p_entry",AuthInput.uuid(v("entry"))).put("p_id",AuthInput.uuid(v("id"))).put("p_revision",revision(v("revision")))
                        .put("p_action",action).put("p_principal",principal).put("p_interest",interest).put("p_discount",discount)
                        .put("p_date",date(v("date"))).put("p_reversal",if(v("reversal").isEmpty())JSONObject.NULL else AuthInput.uuid(v("reversal")))
                        .put("p_reason",v("reason"))
                    "apply_entry_event"
                }
                "finance.series.change"->{
                    val action=v("action").takeIf{it in setOf("pause","resume","end","edit_future")}?:invalid()
                    if(action!="edit_future"&&listOf("from","name","cents","dueOffset").any{v(it).isNotEmpty()})invalid()
                    body.put("p_series",AuthInput.uuid(v("series"))).put("p_command",AuthInput.uuid(v("id")))
                        .put("p_revision",revision(v("revision"))).put("p_action",action)
                        .put("p_from",if(action=="edit_future")date(v("from")) else JSONObject.NULL)
                        .put("p_description",if(action=="edit_future")AuthInput.name(v("name")) else JSONObject.NULL)
                        .put("p_amount",if(v("cents").isEmpty())JSONObject.NULL else cents(v("cents")).takeIf{it>0}?:invalid())
                        .put("p_due_offset",if(action=="edit_future")v("dueOffset").toIntOrNull()?.takeIf{it in 0..365}?:invalid() else JSONObject.NULL)
                    "change_series"
                }
                "finance.series.create","finance.installment.create"->{
                    val kind=v("kind").takeIf{it in setOf("income","expense","transfer")}?:invalid()
                    val unit=v("unit").takeIf{it in setOf("day","week","month","year")}?:invalid()
                    fun optional(k:String):Any=if(v(k).isEmpty())JSONObject.NULL else AuthInput.uuid(v(k))
                    val step=v("step").toIntOrNull()?.takeIf{it in 1..365}?:invalid()
                    val offset=v("dueOffset").toIntOrNull()?.takeIf{it in 0..365}?:invalid()
                    if(method=="finance.series.create"&&v("endDate").isNotEmpty()&&v("endCount").isNotEmpty())invalid()
                    body.put("p_series",AuthInput.uuid(v("id"))).put("p_kind",kind).put("p_description",AuthInput.name(v("name")))
                        .put(if(method=="finance.installment.create")"p_total" else "p_amount_cents",cents(v("cents")).takeIf{it>0}?:invalid()).put("p_source",optional("source"))
                        .put("p_destination",optional("destination")).put("p_category",optional("category"))
                        .put("p_anchor",date(v("anchor"))).put("p_due_offset",offset).put("p_unit",unit).put("p_step",step)
                        .put("p_note",v("note"))
                    if(method=="finance.installment.create"){
                        body.put("p_count",v("endCount").toIntOrNull()?.takeIf{it in 1..10000}?:invalid())
                        "create_installment"
                    }else{
                        body.put("p_end_date",if(v("endDate").isEmpty())JSONObject.NULL else date(v("endDate")))
                            .put("p_end_count",if(v("endCount").isEmpty())JSONObject.NULL else v("endCount").toIntOrNull()?.takeIf{it in 1..10000}?:invalid())
                        "create_recurring"
                    }
                }
                "finance.entry.save"->{
                    val kind=v("kind").takeIf{it in setOf("income","expense","transfer")}?:invalid()
                    val value=cents(v("cents")).takeIf{it>0}?:invalid()
                    val rev=if(v("revision")=="0")0L else revision(v("revision"))
                    fun optional(k:String):Any=if(v(k).isEmpty())JSONObject.NULL else AuthInput.uuid(v(k))
                    body.put("p_id",AuthInput.uuid(v("id"))).put("p_revision",rev)
                        .put("p_kind",kind).put("p_description",AuthInput.name(v("name"))).put("p_amount_cents",value)
                        .put("p_source",optional("source")).put("p_destination",optional("destination")).put("p_category",optional("category"))
                        .put("p_competence",date(v("competence"))).put("p_due_date",date(v("due"))).put("p_note",v("note"))
                    "save_entry"
                }
                "finance.account.create"->{
                    val kind=v("kind").takeIf{it in setOf("checking","digital","savings","investment","cash","personal","business","other","credit_card")}?:invalid()
                    val value=cents(v("cents"))
                    body.put("p_holder",AuthInput.uuid(v("holder"))).put("p_kind",kind).put("p_opening_cents",value).put("p_opening_date",date(v("date")))
                        .put("p_institution",v("institution")).put("p_note",v("note"))
                    if(kind=="credit_card"){
                        if(value!=0L)invalid()
                        body.put("p_closing_day",day(v("closing"))).put("p_due_day",day(v("due")))
                        if(v("limit").isNotEmpty())body.put("p_limit_cents",cents(v("limit")).takeIf{it>=0}?:invalid())
                    }else if(listOf("closing","due","limit").any{v(it).isNotEmpty()})invalid()
                    "create_financial_account"
                }
                "finance.card.update"->{
                    body.put("p_account",AuthInput.uuid(v("account"))).put("p_revision",revision(v("revision")))
                        .put("p_closing_day",day(v("closing"))).put("p_due_day",day(v("due")))
                    if(v("limit").isNotEmpty())body.put("p_limit_cents",cents(v("limit")).takeIf{it>=0}?:invalid())
                    "update_card_configuration"
                }
                "finance.account.update"->{
                    body.put("p_account",AuthInput.uuid(v("account"))).put("p_revision",revision(v("revision")))
                        .put("p_institution",v("institution")).put("p_note",v("note")).put("p_archived",flag(v("archived")))
                    "update_financial_account"
                }
                "finance.category.create","finance.category.version"->{
                    val bucket=v("bucket").takeIf{it in setOf("revenue","fixed_expense","variable_expense","financial_expense","other_expense")}?:invalid()
                    body.put("p_description",v("description")).put("p_bucket",bucket).put("p_from",date(v("date")))
                    if(method=="finance.category.create"){
                        val direction=v("direction").takeIf{it in setOf("income","expense")}?:invalid()
                        if((direction=="income")!=(bucket=="revenue"))invalid()
                        body.put("p_direction",direction).put("p_parent",if(v("parent").isEmpty())JSONObject.NULL else AuthInput.uuid(v("parent")))
                        "create_category"
                    }else{
                        body.put("p_category",AuthInput.uuid(v("category"))).put("p_previous",AuthInput.uuid(v("previous"))).put("p_enabled",flag(v("enabled")))
                        "version_category"
                    }
                }
                else->invalid()
            }
            return obj("id" to AuthInput.uuid(rpc(endpoint,body) as? String?:""))
        }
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
        if(kind=="report_rows"){
            val range=account.split('|')
            if(range.size!=2)invalid()
            val lo=date(range[0]); val hi=date(range[1])
            if(lo<"1901-01-01"||hi>"9998-12-31"||hi<lo||java.time.temporal.ChronoUnit.DAYS.between(java.time.LocalDate.parse(lo),java.time.LocalDate.parse(hi))>366)invalid()
            val offset=if(cursor.isEmpty())0 else cursor.toIntOrNull()?.takeIf{it in 0..999950 && it%50==0}?:invalid()
            val cols="row_id,origin,report_date,kind,entry_id,account_id,source_id,destination_id,category_id,category_name,bucket,responsible_id,description,status,planned_cents,principal_cents,cash_cents,remaining_cents".split(",")
            val rows=projected(list(rpc("report_rows",obj("p_workspace" to workspace,"p_from" to lo,"p_to" to hi,"p_offset" to offset))),cols)
            return obj("rows" to rows,"next" to if(rows.length()==50 && offset<999950)(offset+50).toString() else "")
        }
        if(kind=="calendar_events"){
            val month=date(account+"-01")
            if(month<"1901-01-01"||month>"9998-12-01")invalid()
            val offset=if(cursor.isEmpty())0 else cursor.toIntOrNull()?.takeIf{it in 0..999950 && it%50==0}?:invalid()
            val cols="event_id,entry_id,series_id,source_id,destination_id,kind,description,event_date,competence,due_date,status,origin,amount_cents,cash_cents".split(",")
            val rows=projected(list(rpc("calendar_events",obj("p_workspace" to workspace,"p_month" to month,"p_offset" to offset))),cols)
            return obj("rows" to rows,"next" to if(rows.length()==50 && offset<999950)(offset+50).toString() else "")
        }
        if(kind in setOf("series_v2","series_occurrences")){
            if((kind=="series_occurrences")!=account.isNotEmpty())invalid()
            val offset=if(cursor.isEmpty())0 else cursor.toIntOrNull()?.takeIf{it in 0..999950 && it%50==0}?:invalid()
            val body=obj("p_workspace" to workspace,"p_offset" to offset)
            val (endpoint,cols)=if(kind=="series_occurrences"){
                body.put("p_series",AuthInput.uuid(account))
                "series_occurrences" to "entry_id,ordinal,competence,due_date,amount_cents,status,settled_cents"
            }else "list_series_v2" to "id,kind,description,amount_cents,source_id,destination_id,category_id,anchor_date,due_offset,unit,step,end_date,end_count,generated_count,next_date,can_generate,state,revision,total_cents"
            val rows=projected(list(rpc(endpoint,body)),cols.split(","))
            return obj("rows" to rows,"next" to if(rows.length()==50 && offset<999950)(offset+50).toString() else "")
        }
        if(kind=="recurring"){
            if(account.isNotEmpty())invalid()
            val offset=if(cursor.isEmpty())0 else cursor.toIntOrNull()?.takeIf{it in 0..999950 && it%50==0}?:invalid()
            val cols="id,kind,description,amount_cents,source_id,destination_id,category_id,anchor_date,due_offset,unit,step,end_date,end_count,generated_count,next_date,can_generate".split(",")
            val rows=projected(list(rpc("list_recurring",obj("p_workspace" to workspace,"p_offset" to offset))),cols)
            return obj("rows" to rows,"next" to if(rows.length()==50 && offset<999950)(offset+50).toString() else "")
        }
        if(kind=="month_summary"){
            if(cursor.isNotEmpty())invalid()
            val month=date(account+"-01")
            val b=obj("p_workspace" to workspace,"p_month" to month)
            val cols="accounts_count,opening_cents,closing_cents,income_cents,expense_cents,transfer_cents,opening_changes_cents,expected_income_cents,expected_expense_cents".split(",")
            return obj("rows" to projected(list(rpc("month_summary",b)),cols),"next" to "")
        }
        if(kind in setOf("entry_comments","financial_audit","account_statement")){
            if(kind!="financial_audit" && account.isEmpty())invalid()
            val offset=if(cursor.isEmpty())0 else cursor.toIntOrNull()?.takeIf{it in 0..999950 && it%50==0}?:invalid()
            val b=obj("p_workspace" to workspace,"p_offset" to offset)
            val (name,cols)=when(kind){
                "entry_comments"->{b.put("p_entry",AuthInput.uuid(account));"list_entry_comments" to "id,body,author,created_at,can_comment"}
                "financial_audit"->{b.put("p_entry",if(account.isEmpty())JSONObject.NULL else AuthInput.uuid(account));"list_financial_audit" to "id,entry_id,action,author,occurred_at,before_row,after_row"}
                else->{b.put("p_account",AuthInput.uuid(account));"account_statement" to "id,entry_id,effective_date,action,description,kind,delta_cents,balance_cents"}
            }
            val rows=projected(list(rpc(name,b)),cols.split(","))
            return obj("rows" to rows,"next" to if(rows.length()==50 && offset<999950)(offset+50).toString() else "")
        }
        if(kind in setOf("account_balances","entry_amounts","entry_events")){
            if((kind=="entry_events")!=account.isNotEmpty())invalid()
            val offset=if(cursor.isEmpty())0 else cursor.toIntOrNull()?.takeIf{it in 0..999950 && it%50==0}?:invalid()
            val b=obj("p_workspace" to workspace,"p_offset" to offset)
            val (rpcName,cols)=when(kind){
                "account_balances"->"account_balances" to "account_id,balance_cents"
                "entry_amounts"->"entry_amounts" to "entry_id,settled_cents,remaining_cents,cash_cents,has_history,last_effective_date,revision"
                else->{b.put("p_entry",AuthInput.uuid(account));"list_entry_events" to "id,action,principal_cents,interest_cents,discount_cents,cash_cents,effective_date,reversal_of,reason,reversed,created_at"}
            }
            val rows=projected(list(rpc(rpcName,b)),cols.split(","))
            return obj("rows" to rows,"next" to if(rows.length()==50 && offset<999950)(offset+50).toString() else "")
        }
        if(kind=="entries"){
            if(account.isNotEmpty())invalid()
            val offset=if(cursor.isEmpty())0 else cursor.toIntOrNull()?.takeIf{it in 0..999950 && it%50==0}?:invalid()
            val columns="id,kind,description,amount_cents,source_id,destination_id,category_version_id,competence,due_date,note,status,revision,created_at,updated_at,partial,can_write".split(",")
            val rows=projected(list(rpc("list_entries",obj("p_workspace" to workspace,"p_offset" to offset))),columns)
            return obj("rows" to rows,"next" to if(rows.length()==50 && offset<999950)(offset+50).toString() else "")
        }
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
