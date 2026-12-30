// Dados exclusivamente sintéticos. Nenhuma referência a contas ou usuários reais.
export const DEMO_MONTH = '2027-01';
export const DEMO_TODAY = '2027-01-15';
const freeze = (obj) => { Object.values(obj).forEach(value => { if (value && typeof value === 'object' && !Object.isFrozen(value)) freeze(value); }); return Object.freeze(obj); };
export const fixtures = freeze({
  workspaces: [
    { id:'family', name:'Financeiro familiar', type:'Familiar', icon:'users' },
    { id:'personal', name:'Finanças pessoais', type:'Pessoal', icon:'user' },
    { id:'business', name:'Gestão empresarial', type:'Empresarial', icon:'building' }
  ],
  accounts: [
    { id:'f-main', workspace:'family', name:'Conta conjunta', kind:'Conta corrente', opening:850000, icon:'wallet' },
    { id:'f-reserve', workspace:'family', name:'Reserva familiar', kind:'Poupança', opening:1200000, icon:'shield' },
    { id:'f-cash', workspace:'family', name:'Dinheiro', kind:'Dinheiro em espécie', opening:50000, icon:'banknote' },
    { id:'p-main', workspace:'personal', name:'Conta pessoal', kind:'Conta digital', opening:730000, icon:'wallet' },
    { id:'p-reserve', workspace:'personal', name:'Reserva pessoal', kind:'Investimentos', opening:1800000, icon:'trend' },
    { id:'b-main', workspace:'business', name:'Conta operação', kind:'Conta empresarial', opening:2600000, icon:'building' },
    { id:'b-cash', workspace:'business', name:'Caixa', kind:'Dinheiro em espécie', opening:80000, icon:'banknote' }
  ],
  entries: [
    { id:'f01', workspace:'family', title:'Salário', category:'Trabalho', type:'income', to:'f-main', amount:850000, due:'2027-01-05', paid:'2027-01-05' },
    { id:'f02', workspace:'family', title:'Supermercado', category:'Alimentação', type:'expense', from:'f-main', amount:48590, due:'2027-01-07', paid:'2027-01-07' },
    { id:'f03', workspace:'family', title:'Aluguel', category:'Moradia', type:'expense', from:'f-main', amount:230000, due:'2027-01-10', paid:null },
    { id:'f04', workspace:'family', title:'Plano de saúde', category:'Saúde', type:'expense', from:'f-main', amount:68000, due:'2027-01-11', paid:'2027-01-11' },
    { id:'f05', workspace:'family', title:'Reserva mensal', category:'Transferência', type:'transfer', from:'f-main', to:'f-reserve', amount:50000, due:'2027-01-12', paid:'2027-01-12' },
    { id:'f06', workspace:'family', title:'Conta de energia', category:'Moradia', type:'expense', from:'f-main', amount:35000, due:'2027-01-19', paid:null },
    { id:'f07', workspace:'family', title:'Internet', category:'Moradia', type:'expense', from:'f-main', amount:11990, due:'2027-01-23', paid:null },
    { id:'f08', workspace:'family', title:'Prestação de serviço', category:'Trabalho', type:'income', to:'f-main', amount:180000, due:'2027-01-25', paid:null },
    { id:'f09', workspace:'family', title:'Transporte', category:'Transporte', type:'expense', from:'f-cash', amount:15000, due:'2027-01-14', paid:'2027-01-14' },
    { id:'f10', workspace:'family', title:'Receita de dezembro', category:'Trabalho', type:'income', to:'f-main', amount:790000, due:'2026-12-05', paid:'2026-12-05' },
    { id:'f11', workspace:'family', title:'Despesas de dezembro', category:'Moradia', type:'expense', from:'f-main', amount:360000, due:'2026-12-20', paid:'2026-12-20' },
    { id:'f12', workspace:'family', title:'Receita de novembro', category:'Trabalho', type:'income', to:'f-main', amount:810000, due:'2026-11-05', paid:'2026-11-05' },
    { id:'f13', workspace:'family', title:'Despesas de novembro', category:'Moradia', type:'expense', from:'f-main', amount:405000, due:'2026-11-18', paid:'2026-11-18' },
    { id:'p01', workspace:'personal', title:'Rendimento registrado', category:'Rendimentos', type:'income', to:'p-main', amount:120000, due:'2027-01-04', paid:'2027-01-04' },
    { id:'p02', workspace:'personal', title:'Academia', category:'Saúde', type:'expense', from:'p-main', amount:11990, due:'2027-01-10', paid:'2027-01-10' },
    { id:'p03', workspace:'personal', title:'Aporte', category:'Transferência', type:'transfer', from:'p-main', to:'p-reserve', amount:60000, due:'2027-01-12', paid:'2027-01-12' },
    { id:'p04', workspace:'personal', title:'Assinatura', category:'Serviços', type:'expense', from:'p-main', amount:4990, due:'2027-01-28', paid:null },
    { id:'b01', workspace:'business', title:'Serviço prestado', category:'Serviços', type:'income', to:'b-main', amount:2400000, due:'2027-01-06', paid:'2027-01-06' },
    { id:'b02', workspace:'business', title:'Fornecedor', category:'Operacional', type:'expense', from:'b-main', amount:680000, due:'2027-01-10', paid:'2027-01-10' },
    { id:'b03', workspace:'business', title:'Contrato de manutenção', category:'Serviços', type:'expense', from:'b-main', amount:96000, due:'2027-01-22', paid:null },
    { id:'b04', workspace:'business', title:'Fatura a receber', category:'Serviços', type:'income', to:'b-main', amount:850000, due:'2027-01-27', paid:null }
  ],
  inbox: [ {id:'demo-1',workspace:'family',title:'Compra em transporte',amount:3250,reason:'Categoria não identificada'}, {id:'demo-2',workspace:'family',title:'Recebimento identificado',amount:65000,reason:'Conta não identificada'} ]
});
