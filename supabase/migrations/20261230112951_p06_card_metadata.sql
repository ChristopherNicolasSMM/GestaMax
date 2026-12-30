-- P06: somente configuração futura do cartão, nunca altera faturas existentes.
begin;
create function gestamax_private.update_card_configuration(p_workspace uuid,p_account uuid,p_revision bigint,p_closing_day integer,p_due_day integer,p_limit_cents bigint)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; updated uuid;
begin
 perform 1 from public.workspaces where id=p_workspace and active for update;
 if not found or gestamax_private.verified_email() is null or not gestamax_private.is_holder(p_workspace,p_account) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 actor:=gestamax_private.active_member(p_workspace);
 if p_closing_day is null or p_due_day is null then raise exception 'INVALID_CARD' using errcode='22023'; end if;
 update public.accounts set revision=revision+1 where workspace_id=p_workspace and id=p_account and kind='credit_card' and archived_at is null and revision=p_revision returning id into updated;
 if not found then raise exception 'STALE_OR_INACTIVE_CARD' using errcode='23514'; end if;
 update public.credit_cards set closing_day=p_closing_day,due_day=p_due_day,credit_limit_cents=p_limit_cents where workspace_id=p_workspace and account_id=updated;
 if not found then raise exception 'INVALID_CARD' using errcode='23514'; end if;
 insert into gestamax_private.finance_audit(workspace_id,actor_member_id,account_id,action) values(p_workspace,actor,updated,'card_configuration_update');
 return updated;
end $$;
create function public.update_card_configuration(p_workspace uuid,p_account uuid,p_revision bigint,p_closing_day integer,p_due_day integer,p_limit_cents bigint default null)
returns uuid language sql security invoker set search_path='' as $$ select gestamax_private.update_card_configuration(p_workspace,p_account,p_revision,p_closing_day,p_due_day,p_limit_cents) $$;
revoke all on function gestamax_private.update_card_configuration(uuid,uuid,bigint,integer,integer,bigint),public.update_card_configuration(uuid,uuid,bigint,integer,integer,bigint) from public,anon,authenticated,service_role;
grant execute on function gestamax_private.update_card_configuration(uuid,uuid,bigint,integer,integer,bigint),public.update_card_configuration(uuid,uuid,bigint,integer,integer,bigint) to authenticated;
-- Datas civis: dias inexistentes são limitados ao último dia do mês.
-- Compra no fechamento pertence à fatura seguinte; vencimento é a primeira
-- ocorrência configurada estritamente posterior ao fechamento.
create function gestamax_private.card_cycle_for_purchase(p_purchase date,p_closing_day integer,p_due_day integer)
returns table(closing_date date,due_date date)
language plpgsql immutable set search_path='' as $$
declare m date; d date;
begin
 if p_purchase is null or p_purchase not between date '1900-01-01' and date '9999-12-31'
   or p_closing_day is null or p_closing_day not between 1 and 31
   or p_due_day is null or p_due_day not between 1 and 31 then raise exception 'INVALID_CARD_CYCLE' using errcode='22023'; end if;
 m:=date_trunc('month',p_purchase::timestamp)::date;
 closing_date:=least(m+(p_closing_day-1),(m+interval '1 month')::date-1);
 if p_purchase>=closing_date then
  m:=(m+interval '1 month')::date;
  closing_date:=least(m+(p_closing_day-1),(m+interval '1 month')::date-1);
 end if;
 d:=least(m+(p_due_day-1),(m+interval '1 month')::date-1);
 if d<=closing_date then
  m:=(m+interval '1 month')::date;
  d:=least(m+(p_due_day-1),(m+interval '1 month')::date-1);
 end if;
 if d>date '9999-12-31' then raise exception 'INVALID_CARD_CYCLE' using errcode='22023'; end if;
 due_date:=d;
 return next;
end $$;
revoke all on function gestamax_private.card_cycle_for_purchase(date,integer,integer) from public,anon,authenticated,service_role;
commit;
