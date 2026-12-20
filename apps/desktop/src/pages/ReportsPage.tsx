import React, { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, BarChart3, CalendarDays,
  FileSpreadsheet, IndianRupee, Package, Receipt, Search, ShoppingBag, Wallet,
  AlertTriangle, TrendingUp, Users, RotateCcw, Tag, Info,
} from 'lucide-react'
import { usePosStore, type Sale } from '../stores/posStore'

type Period = 'today' | 'week' | 'month' | 'all' | 'custom'
type View = 'overview' | 'invoices' | 'inventory'
type Bounds = { from: string; to: string }
type Dated<T> = { record: T; date: Date | null }
type Metric = 'amount' | 'count'
const money = (n: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 2,
}).format(n)
const number = (n: number) => n.toLocaleString('en-IN')
const n = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? v : 0
const sum = <T,>(items: T[], fn: (v: T) => number) => items.reduce((a, v) => a + n(fn(v)), 0)
const dateKey = (d: Date) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
const dayLabel = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const monthNames = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
const shortDate = (key: string) => { const d = parseDate(key); return d ? dayLabel(d) : key }

// Dates stored by the application include ISO, en-IN numeric dates, written dates,
// and legacy "Today" labels. Never interpret an old "Today" label as today's date.
function makeDate(y: number, m: number, d: number, time = ''): Date | null {
  const date = new Date(y, m - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null
  const t = time.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i)
  if (t) {
    let h = Number(t[1]); const min = Number(t[2]); const sec = Number(t[3] || 0)
    if (t[4]) { if (h < 1 || h > 12) return null; h = h % 12 + (t[4].toLowerCase() === 'pm' ? 12 : 0) }
    if (h > 23 || min > 59 || sec > 59) return null
    date.setHours(h, min, sec, 0)
  }
  return date
}
function parseDate(raw?: string): Date | null {
  const s = (raw || '').trim().replace(/[\u202f\u00a0]/g, ' ')
  if (!s || /^(today|yesterday)\b/i.test(s)) return null
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})(.*)$/)
  if (iso) {
    const local = makeDate(+iso[1], +iso[2], +iso[3], iso[4])
    if (!local) return null
    if (/[T ]\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
      const d = new Date(s); return Number.isFinite(d.getTime()) ? d : null
    }
    return local
  }
  const written = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(.*)$/)
  if (written) {
    const month = monthNames.indexOf(written[2].slice(0,3).toLowerCase()) + 1
    return month ? makeDate(+written[3], month, +written[1], written[4]) : null
  }
  const indian = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(.*)$/)
  return indian ? makeDate(+indian[3], +indian[2], +indian[1], indian[4]) : null
}
function recordDate(record: { date: string; id: string; paidAt?: string }): Date | null {
  const explicit = parseDate(record.date)
  if (explicit) return explicit
  const paid = parseDate(record.paidAt)
  if (paid) return paid
  // Checkout/return IDs in the store are generated using Date.now().
  const stamp = record.id.match(/^(?:sale|ret|exch)-(\d{13})$/)
  if (!stamp) return null
  const date = new Date(Number(stamp[1]))
  return Number.isFinite(date.getTime()) ? date : null
}
function getBounds(period: Period, today: Date, custom: Bounds): Bounds {
  const end = dateKey(today)
  if (period === 'all') return { from: '', to: '' }
  if (period === 'custom') return custom
  const start = new Date(today)
  if (period === 'week') start.setDate(start.getDate() - 6)
  if (period === 'month') start.setDate(1)
  return { from: dateKey(start), to: end }
}
function inBounds(date: Date | null, bounds: Bounds) {
  if (!bounds.from && !bounds.to) return true
  if (!date) return false
  const key = dateKey(date)
  return (!bounds.from || key >= bounds.from) && (!bounds.to || key <= bounds.to)
}
function isSale(s: Sale) {
  return s.billingMode !== 'Estimate' && s.isPaid !== false &&
    ['Completed', 'Partially Returned', 'Returned', 'Converted'].includes(s.status)
}
function csvCell(value: unknown) {
  // Prevent spreadsheet-formula injection through user-controlled text fields.
  let str = String(value ?? '')
  if (typeof value !== 'number' && /^[\s\u0000-\u001f]*[=+\-@\t\r]/.test(str)) str = "'" + str
  return '"' + str.replace(/"/g, '""') + '"'
}
function saveCSV(name: string, rows: unknown[][]) {
  const blob = new Blob(['\uFEFF', rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const card = 'min-w-0 rounded-2xl border border-[#e7e1d9] bg-white p-4 sm:p-5'
const btn = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#e0d9d0] bg-white px-3 py-2 text-sm font-semibold text-[#39312b] hover:bg-[#f6f2ed] focus-visible:ring-2 focus-visible:ring-[#a57a48] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#28231f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#453a32] focus-visible:ring-2 focus-visible:ring-[#a57a48] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
const input = 'min-h-11 w-full min-w-0 rounded-xl border border-[#e0d9d0] bg-white px-3 py-2 text-base text-[#28231f] outline-none focus:ring-2 focus:ring-[#b9966d]/50'
const heading = 'text-base font-semibold tracking-tight text-[#28231f]'
const subtle = 'text-sm text-stone-500'
const periods: { id: Period; label: string }[] = [
  { id: 'today', label: 'Today' }, { id: 'week', label: 'Last 7 days' },
  { id: 'month', label: 'This month' }, { id: 'all', label: 'All time' },
  { id: 'custom', label: 'Custom' },
]
function Empty({ text = 'No records in this period.' }: { text?: string }) {
  return <div className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-stone-200 p-4 text-center text-sm text-stone-500"><BarChart3 className="h-6 w-6 text-stone-400"/>{text}</div>
}
function Stat({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: React.ElementType }) {
  return <div className={card}><div className="flex items-center gap-2 text-sm font-medium text-stone-600"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f3eee7] text-[#906b43]"><Icon className="h-4 w-4"/></span><span>{label}</span></div><div className="mt-3 break-words text-xl font-semibold tracking-tight text-[#28231f] tabular-nums sm:text-2xl">{value}</div><p className="mt-1 text-xs leading-relaxed text-stone-500">{detail}</p></div>
}
function Detail({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-3 py-2.5 text-sm"><span className="text-stone-600">{label}</span><strong className="max-w-[56%] break-words text-right font-semibold tabular-nums text-[#28231f]">{value}</strong></div>
}
function Ranked({ rows, empty = 'No data in this period.' }: { rows: { key: string; label: string; detail?: string; value: number; formatted: string }[]; empty?: string }) {
  const max = Math.max(1, ...rows.map(r => r.value))
  return rows.length ? <div className="space-y-4">{rows.map(r => <div key={r.key} className="min-w-0"><div className="flex items-start justify-between gap-3 text-sm"><div className="min-w-0"><div className="break-words font-medium text-[#28231f]">{r.label}</div>{r.detail && <div className="text-xs text-stone-500">{r.detail}</div>}</div><span className="max-w-[48%] shrink-0 break-words text-right font-semibold tabular-nums">{r.formatted}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#eee9e3]"><div className="h-full rounded-full bg-[#a57a48]" style={{width: Math.max(0, r.value / max * 100) + '%'}}/></div></div>)}</div> : <Empty text={empty}/>
}
function buildTrend(rows: Dated<Sale>[], bounds: Bounds, period: Period) {
  const dated = rows.filter(r => r.date !== null)
  const sorted = dated.map(r => r.date as Date).sort((a,b) => +a - +b)
  const start = parseDate(bounds.from) || sorted[0]
  const end = parseDate(bounds.to) || sorted[sorted.length - 1]
  if (!start || !end || dateKey(start) > dateKey(end)) return []
  const days = (+new Date(end.getFullYear(),end.getMonth(),end.getDate()) - +new Date(start.getFullYear(),start.getMonth(),start.getDate())) / 86400000
  const hourly = period === 'today'
  const monthly = !hourly && days > 45
  const key = (d: Date) => hourly ? String(d.getHours()) : monthly ? dateKey(d).slice(0,7) : dateKey(d)
  const bucketLabel = (d: Date) => hourly ? String(d.getHours()).padStart(2,'0') + ':00' : d.toLocaleDateString('en-IN', monthly ? { month:'short',year:'2-digit' } : {day:'numeric',month:'short'})
  const buckets = new Map<string,{ key:string; label:string; amount:number; count:number }>()
  const add = (d: Date) => { const k = key(d); if (!buckets.has(k)) buckets.set(k,{key:k,label:bucketLabel(d),amount:0,count:0}) }
  if (hourly) {
    for(let h=0; h<24; h++) { const d=new Date(start); d.setHours(h,0,0,0); add(d) }
  } else if (monthly) {
    const d = new Date(start.getFullYear(),start.getMonth(),1)
    // Very long ranges use only observed months rather than generating thousands of empty bars.
    if (days <= 3650) while (dateKey(d).slice(0,7) <= dateKey(end).slice(0,7)) { add(d); d.setMonth(d.getMonth()+1) }
  } else {
    const d = new Date(start.getFullYear(),start.getMonth(),start.getDate())
    while (dateKey(d) <= dateKey(end)) { add(d); d.setDate(d.getDate()+1) }
  }
  dated.forEach(({record,date}) => { const d = date as Date; add(d); const b = buckets.get(key(d))!; b.amount += n(record.grandTotal); b.count++ })
  return Array.from(buckets.values()).sort((a,b) => hourly ? Number(a.key)-Number(b.key) : a.key.localeCompare(b.key))
}

export const ReportsPage: React.FC = () => {
  const sales = usePosStore(s => s.sales)
  const purchases = usePosStore(s => s.purchases)
  const products = usePosStore(s => s.products)
  const returns = usePosStore(s => s.returns)
  const exchanges = usePosStore(s => s.exchanges)
  const [today, setToday] = useState(() => new Date())
  const [period, setPeriod] = useState<Period>('today')
  const [custom, setCustom] = useState<Bounds>(() => ({from:dateKey(new Date()),to:dateKey(new Date())}))
  const [view,setView] = useState<View>('overview')
  const [metric,setMetric] = useState<Metric>('amount')
  const [search,setSearch] = useState('')
  const [status,setStatus] = useState('all')
  const [payment,setPayment] = useState('all')
  const [page,setPage] = useState(1)
  const [stockSearch,setStockSearch] = useState('')
  const [stockFilter,setStockFilter] = useState('all')
  const [stockPage,setStockPage] = useState(1)
  useEffect(() => { const timer=window.setInterval(() => setToday(new Date()), 60000); return () => window.clearInterval(timer) }, [])
  const bounds = getBounds(period,today,custom)
  const valid = period !== 'custom' || (!!custom.from && !!custom.to && custom.from <= custom.to)
  const range = period === 'all' ? 'All recorded dates' : valid ? bounds.from===bounds.to ? shortDate(bounds.from) : shortDate(bounds.from)+' – '+shortDate(bounds.to) : 'Choose a valid date range'
  const datedSales = useMemo(() => sales.map(record => ({record,date:recordDate(record)})),[sales])
  const datedPurchases = useMemo(() => purchases.map(record => ({record,date:recordDate(record)})),[purchases])
  const datedReturns = useMemo(() => (returns || []).map(record => ({record,date:recordDate(record)})),[returns])
  const datedExchanges = useMemo(() => (exchanges || []).map(record => ({record,date:recordDate(record)})),[exchanges])
  const invoiceRows = useMemo(() => valid ? datedSales.filter(r=>inBounds(r.date,bounds)).sort((a,b)=>(b.date?.getTime()??0)-(a.date?.getTime()??0)) : [],[datedSales,valid,bounds.from,bounds.to])
  const billedRows = useMemo(() => invoiceRows.filter(r=>isSale(r.record)),[invoiceRows])
  const bought = useMemo(() => valid ? datedPurchases.filter(r=>inBounds(r.date,bounds)).map(r=>r.record) : [],[datedPurchases,valid,bounds.from,bounds.to])
  const returned = useMemo(() => valid ? datedReturns.filter(r=>inBounds(r.date,bounds)).map(r=>r.record) : [],[datedReturns,valid,bounds.from,bounds.to])
  const exchanged = useMemo(() => valid ? datedExchanges.filter(r=>inBounds(r.date,bounds)&&r.record.status==='Completed').map(r=>r.record) : [],[datedExchanges,valid,bounds.from,bounds.to])
  const billed = useMemo(() => billedRows.map(r=>r.record),[billedRows])
  const gross = sum(billed,s=>s.grandTotal)
  const tax = sum(billed,s=>s.taxTotal)
  const discounts = sum(billed,s=>s.totalSavings ?? n(s.itemDiscountTotal)+n(s.billDiscount))
  const returnValue = sum(returned,r=>r.totalRefund)
  const exchangeDifference = sum(exchanged,r=>r.priceDifference)
  const purchased = sum(bought,p=>p.grandTotal)
  const purchasePaid = sum(bought,p=>p.paidAmount)
  const purchaseDue = sum(bought,p=>p.balanceDue)
  const itemsSold = sum(billed,s=>sum(s.items,i=>i.productId.startsWith('gift-')?0:i.qty))
  const avg = billed.length ? gross/billed.length : 0
  const net = gross-returnValue+exchangeDifference
  const unknownDates = [...datedSales,...datedPurchases,...datedReturns,...datedExchanges].filter(r=>!r.date).length
  const totals = useMemo(() => {
    const channels: Record<string,number> = {Cash:0,UPI:0,Card:0,'Unallocated':0}
    let issues=0
    billed.forEach(s=>{
      const total=n(s.grandTotal)
      if(s.paymentMethod==='Split') {
        const split=s.splitDetails
        const values=[n(split?.cash),n(split?.upi),n(split?.card)]
        const allocated=values.reduce((a,b)=>a+b,0)
        if(!split||values.some(v=>v<0)||Math.abs(allocated-total)>0.01) {channels.Unallocated+=total;issues++;return}
        ;['Cash','UPI','Card'].forEach((mode,i)=>{channels[mode]+=values[i]})
        channels.Unallocated+=total-allocated
      } else if (['Cash','UPI','Card'].includes(s.paymentMethod)) channels[s.paymentMethod]+=total
      else if (total!==0) {channels.Unallocated+=total;issues++}
    })
    return {channels,issues}
  },[billed])
  const ranking = useMemo(()=>{
    const productMap=new Map(products.map(p=>[p.id,p]))
    const productsSold=new Map<string,{key:string;label:string;qty:number;amount:number}>()
    const categoriesSold=new Map<string,{key:string;label:string;qty:number}>()
    const staff=new Map<string,{key:string;label:string;count:number;amount:number}>()
    const coupons=new Map<string,{key:string;label:string;count:number;amount:number;discount:number}>()
    billed.forEach(s=>{
      const cashier=s.cashierName||'Unknown cashier'
      const st=staff.get(cashier)||{key:cashier,label:cashier,count:0,amount:0}
      st.count++;st.amount+=n(s.grandTotal);staff.set(cashier,st)
      if(s.couponCode||s.couponId||s.influencerId){
        const key=s.influencerId||s.couponId||s.couponCode||'unknown'
        const row=coupons.get(key)||{key,label:s.influencerName||s.couponName||s.couponCode||'Campaign',count:0,amount:0,discount:0}
        row.count++;row.amount+=n(s.grandTotal);row.discount+=n(s.couponDiscount);coupons.set(key,row)
      }
      s.items.forEach(i=>{
        if(i.productId.startsWith('gift-'))return
        const p=productMap.get(i.productId)
        const stat=productsSold.get(i.productId)||{key:i.productId,label:p?.name||i.productName,qty:0,amount:0}
        stat.qty+=n(i.qty);stat.amount+=n(i.total);productsSold.set(i.productId,stat)
        const category=p?.categoryName||'Uncategorised / historical'
        const cat=categoriesSold.get(category)||{key:category,label:category,qty:0}
        cat.qty+=n(i.qty);categoriesSold.set(category,cat)
      })
    })
    return {
      products:Array.from(productsSold.values()).sort((a,b)=>b.qty-a.qty).slice(0,6),
      categories:Array.from(categoriesSold.values()).sort((a,b)=>b.qty-a.qty).slice(0,6),
      staff:Array.from(staff.values()).sort((a,b)=>b.amount-a.amount).slice(0,6),
      coupons:Array.from(coupons.values()).sort((a,b)=>b.count-a.count).slice(0,6),
    }
  },[billed,products])
  const trend=useMemo(()=>buildTrend(billedRows,bounds,period),[billedRows,bounds.from,bounds.to,period])
  const maxTrend=Math.max(1,...trend.map(t=>t[metric]))
  const activeProducts=useMemo(()=>products.filter(p=>p.status==='active'),[products])
  const lowStock=activeProducts.filter(p=>p.currentStock>0&&p.currentStock<=p.minStockThreshold).length
  const outStock=activeProducts.filter(p=>p.currentStock<=0).length
  const stockUnits=sum(activeProducts,p=>Math.max(0,p.currentStock))
  const stockCost=sum(activeProducts,p=>Math.max(0,p.currentStock)*n(p.purchasePrice))
  const stockRows=useMemo(()=>activeProducts.filter(p=>{
    const q=stockSearch.trim().toLowerCase()
    return (!q||[p.name,p.sku,p.barcode,p.categoryName].some(v=>String(v||'').toLowerCase().includes(q))) &&
      (stockFilter==='all'||(stockFilter==='out'&&p.currentStock<=0)||(stockFilter==='low'&&p.currentStock>0&&p.currentStock<=p.minStockThreshold))
  }).sort((a,b)=>a.currentStock-b.currentStock||a.name.localeCompare(b.name)),[activeProducts,stockSearch,stockFilter])
  const filtered=useMemo(()=>invoiceRows.filter(({record:s})=>{
    const q=search.trim().toLowerCase()
    return (!q||[s.invoiceNo,s.customerName,s.customerPhone,s.cashierName,s.couponCode].some(v=>String(v||'').toLowerCase().includes(q))) &&
      (status==='all'||(status==='sales'?isSale(s):status==='estimates'?s.billingMode==='Estimate':s.status===status)) &&
      (payment==='all'||s.paymentMethod===payment)
  }),[invoiceRows,search,status,payment])
  const pageSize=15
  const maxPage=Math.max(1,Math.ceil(filtered.length/pageSize)), currentPage=Math.min(page,maxPage)
  const stockMaxPage=Math.max(1,Math.ceil(stockRows.length/pageSize)), currentStockPage=Math.min(stockPage,stockMaxPage)
  const list=filtered.slice((currentPage-1)*pageSize,currentPage*pageSize)
  const exportName=(kind:string)=>'ALAN-'+kind+'-'+(period==='all'?'all':bounds.from+'-to-'+bounds.to)+'.csv'
  const exportInvoices=()=>saveCSV(exportName('Invoices'),[
    ['Invoice','Date','Customer','Cashier','Billing mode','Status','Included in sales','Payment method','Item quantity','Invoice tax','Discounts','Total','Coupon','Influencer'],
    ...filtered.map(({record:s,date})=>[s.invoiceNo,date?dateKey(date):s.date,s.customerName,s.cashierName,s.billingMode||'GST',s.status,isSale(s)?'Yes':'No',s.paymentMethod,sum(s.items,i=>i.qty),n(s.taxTotal),n(s.totalSavings??n(s.itemDiscountTotal)+n(s.billDiscount)),n(s.grandTotal),s.couponCode,s.influencerName])
  ])
  const exportSummary=()=>saveCSV(exportName('Summary'),[
    ['Period',range],['Metric','Value'],
    ['Recorded invoice total',gross],['Included invoices',billed.length],['Average invoice',avg],['Items billed excluding gifts',itemsSold],
    ['Recorded invoice GST before return adjustments',tax],['Recorded discounts',discounts],
    ['Return value',returnValue],['Exchange price difference',exchangeDifference],['Sales after recorded adjustments',net],
    ...Object.entries(totals.channels).map(([k,v])=>['Billed '+k,v]),
    ['Purchase invoice total',purchased],['Paid against selected purchases',purchasePaid],['Balance due on selected purchases',purchaseDue],
    ['Invoices with unmatched payments',totals.issues],['Undated records across store',unknownDates],
  ])
  const exportStock=()=>saveCSV('ALAN-Stock-'+dateKey(today)+'.csv',[
    ['Product','SKU','Barcode','Category','Units','Minimum','Unit purchase price','Estimated stock cost'],
    ...stockRows.map(p=>[p.name,p.sku,p.barcode,p.categoryName,n(p.currentStock),n(p.minStockThreshold),n(p.purchasePrice),Math.max(0,n(p.currentStock))*n(p.purchasePrice)])
  ])
  const choosePeriod=(p:Period)=>{setPeriod(p);setPage(1)}
  return (
    <main className="mx-auto w-full min-w-0 max-w-[1600px] space-y-5 p-3 text-[#28231f] sm:p-6 lg:space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Reports &amp; analytics</h1><p className="mt-1 text-sm text-stone-500">Sales, payments and inventory performance.</p></div>
        <button className={primary+' w-full sm:w-auto'} onClick={view==='inventory'?exportStock:view==='invoices'?exportInvoices:exportSummary} disabled={view!=='inventory'&&!valid}><ArrowDownToLine className="h-4 w-4"/> {view==='inventory'?'Export inventory':view==='invoices'?'Export invoices':'Export summary'}</button>
      </header>
      <nav aria-label="Report sections" className="grid grid-cols-3 gap-1 rounded-xl border border-[#e7e1d9] bg-[#f5f1ec] p-1 sm:inline-grid sm:w-auto">
        {([{id:'overview',label:'Overview',icon:BarChart3},{id:'invoices',label:'Invoices',icon:Receipt},{id:'inventory',label:'Inventory',icon:Package}] as const).map(t=><button key={t.id} aria-pressed={view===t.id} onClick={()=>setView(t.id)} className={'flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition sm:px-5 sm:text-sm '+(view===t.id?'bg-white text-[#28231f] shadow-sm':'text-stone-600 hover:bg-white/60')}><t.icon className="hidden h-4 w-4 sm:block"/>{t.label}</button>)}
      </nav>
      {view!=='inventory'&&<section className={card+' space-y-3'}>
        <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-[#906b43]"/> {range}</div><span className="text-xs text-stone-500">Local POS calendar</span></div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">{periods.map(p=><button key={p.id} aria-pressed={period===p.id} onClick={()=>choosePeriod(p.id)} className={btn+' '+(period===p.id?'!border-[#28231f] !bg-[#28231f] !text-white':'')}>{p.label}</button>)}</div>
        {period==='custom'&&<div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm font-medium">From<input type="date" className={input} value={custom.from} max={custom.to||undefined} onChange={e=>{setCustom(v=>({...v,from:e.target.value}));setPage(1)}}/></label><label className="space-y-1 text-sm font-medium">To<input type="date" className={input} value={custom.to} min={custom.from||undefined} onChange={e=>{setCustom(v=>({...v,to:e.target.value}));setPage(1)}}/></label></div>}
        {!valid&&<p role="alert" className="text-sm text-rose-700">Select both dates. The start cannot be after the end.</p>}
        {!!unknownDates&&<p className="flex items-start gap-2 text-xs leading-relaxed text-stone-600"><AlertTriangle className="h-4 w-4 shrink-0 text-[#906b43]"/>{unknownDates} store records have no recoverable date. They are only included in All time totals and are excluded from dated trends.</p>}
      </section>}
      {view==='overview'&&valid&&<>
        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4">
          <Stat label="Billed sales" value={money(gross)} detail="Paid sales invoices before returns" icon={IndianRupee}/>
          <Stat label="Bills issued" value={number(billed.length)} detail={number(itemsSold)+' items billed, excluding gifts'} icon={Receipt}/>
          <Stat label="Average bill" value={money(avg)} detail="Average original invoice value" icon={ShoppingBag}/>
          <Stat label="After adjustments" value={money(net)} detail="Billed sales − returns + exchange difference" icon={TrendingUp}/>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <section className={card}>
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className={heading}>Sales trend</h2><p className={subtle}>Original invoice activity</p></div><div className="flex gap-1 rounded-lg bg-[#f5f1ec] p-1">{([{id:'amount',label:'Sales'},{id:'count',label:'Bills'}] as const).map(m=><button key={m.id} aria-pressed={metric===m.id} onClick={()=>setMetric(m.id)} className={'min-h-9 rounded-md px-3 text-xs font-semibold '+(metric===m.id?'bg-white shadow-sm':'text-stone-500')}>{m.label}</button>)}</div></div>
            <div className="mt-4"><div className="text-2xl font-semibold tabular-nums">{metric==='amount'?money(gross):number(billed.length)}</div><p className="text-xs text-stone-500">{range}</p></div>
            {billedRows.some(r=>r.date)&&trend.length?<div className="mt-5 overflow-x-auto pb-2" tabIndex={0} aria-label="Scrollable trend chart">
              <div className="flex h-52 items-end gap-2 border-b border-stone-200" style={{minWidth:Math.max(280,trend.length*34)}}>
                {trend.map(t=><div key={t.key} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={t.label+': '+(metric==='amount'?money(t.amount):number(t.count))}>
                  <span className="mb-1 truncate text-center text-[10px] tabular-nums text-stone-500">{t[metric]>0?(metric==='amount'?number(Math.round(t.amount)):t.count):''}</span>
                  <div className="mx-auto flex w-full max-w-10 items-end rounded-t-md bg-[#f4f0eb]" style={{height:'160px'}}><div className="w-full rounded-t-md bg-[#a57a48]" style={{height:Math.max(0,t[metric]/maxTrend*100)+'%'}}/></div>
                  <span className="mt-2 whitespace-nowrap text-center text-[10px] text-stone-500">{t.label}</span>
                </div>)}
              </div>
            </div>:<div className="mt-4"><Empty text="No dated sales to chart."/></div>}
          </section>
          <section className={card}><h2 className={heading}>Payment breakdown</h2><p className={subtle}>Recorded invoice payments, including splits</p>
            <div className="my-4 flex h-3 overflow-hidden rounded-full bg-[#eee9e3]">{Object.entries(totals.channels).map(([name,v],i)=><div key={name} title={name+': '+money(v)} className={['bg-[#342a23]','bg-[#a57a48]','bg-[#cbb79d]','bg-stone-400'][i]} style={{width:(gross>0?Math.max(0,v/gross*100):0)+'%'}}/>)}</div>
            <div className="divide-y divide-stone-100">{Object.entries(totals.channels).map(([label,v],i)=><div key={label} className="flex items-center justify-between gap-2 py-3 text-sm"><span className="flex items-center gap-2"><span className={'h-2.5 w-2.5 rounded-full '+['bg-[#342a23]','bg-[#a57a48]','bg-[#cbb79d]','bg-stone-400'][i]}/>{label}</span><div className="text-right"><strong className="block font-semibold tabular-nums">{money(v)}</strong><span className="text-xs text-stone-500">{gross>0?(v/gross*100).toFixed(1):'0.0'}%</span></div></div>)}</div>
            {!!totals.issues&&<p role="alert" className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">{totals.issues} payment records need review. Their amounts are shown as unallocated.</p>}
            <p className="mt-3 text-xs leading-relaxed text-stone-500">These are invoice payment amounts, not verified settlements or physical drawer balances.</p>
          </section>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <section className={card}><div className="mb-3 flex items-center gap-2"><Receipt className="h-4 w-4 text-[#906b43]"/><h2 className={heading}>Sales adjustments</h2></div><div className="divide-y divide-stone-100"><Detail label="Original invoice amounts" value={money(gross)}/><Detail label="Recorded discounts (already applied)" value={money(discounts)}/><Detail label={'Return value ('+returned.length+')'} value={money(returnValue)}/><Detail label={'Exchange difference ('+exchanged.length+')'} value={money(exchangeDifference)}/><Detail label="After adjustments" value={money(net)}/></div><p className="mt-2 text-xs text-stone-500">Returns and exchanges use their own transaction dates. This is an operational sales figure, not profit or settled cash.</p></section>
          <section className={card}><div className="mb-3 flex items-center gap-2"><FileSpreadsheet className="h-4 w-4 text-[#906b43]"/><h2 className={heading}>Recorded GST</h2></div><div className="divide-y divide-stone-100"><Detail label="Original invoice tax" value={money(tax)}/><Detail label="Selected purchase tax" value={money(sum(bought,p=>p.tax))}/><Detail label="Included sales invoices" value={number(billed.length)}/></div><div className="mt-3 flex items-start gap-2 rounded-xl bg-[#f5f1ec] p-3 text-xs leading-relaxed text-stone-600"><Info className="h-4 w-4 shrink-0"/>Invoice tax only. Return tax adjustments, tax jurisdiction and eligible credits are not established by these records. No automatic filing liability is calculated.</div></section>
          <section className={card}><div className="mb-3 flex items-center gap-2"><Wallet className="h-4 w-4 text-[#906b43]"/><h2 className={heading}>Purchases</h2></div><div className="divide-y divide-stone-100"><Detail label="Purchase invoices" value={number(bought.length)}/><Detail label="Invoice total" value={money(purchased)}/><Detail label="Paid against these invoices" value={money(purchasePaid)}/><Detail label="Current outstanding" value={money(purchaseDue)}/></div><p className="mt-2 text-xs text-stone-500">Paid and outstanding balances reflect selected purchase invoices, not dated cash outflow.</p></section>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className={card}><div className="mb-5 flex items-center gap-2"><Package className="h-4 w-4 text-[#906b43]"/><h2 className={heading}>Best-selling products</h2></div><Ranked rows={ranking.products.map(p=>({...p,value:p.qty,formatted:number(p.qty)+' units',detail:'Original billed units'}))}/></section>
          <section className={card}><div className="mb-5 flex items-center gap-2"><Tag className="h-4 w-4 text-[#906b43]"/><h2 className={heading}>Category performance</h2></div><Ranked rows={ranking.categories.map(p=>({...p,value:p.qty,formatted:number(p.qty)+' units'}))}/><p className="mt-3 text-xs text-stone-500">Categories use the current catalogue. Rankings are before returns.</p></section>
          <section className={card}><div className="mb-5 flex items-center gap-2"><Users className="h-4 w-4 text-[#906b43]"/><h2 className={heading}>Cashier performance</h2></div><Ranked rows={ranking.staff.map(p=>({...p,value:p.amount,formatted:money(p.amount),detail:p.count+' billed transactions'}))}/></section>
          <section className={card}><div className="mb-5 flex items-center gap-2"><Tag className="h-4 w-4 text-[#906b43]"/><h2 className={heading}>Influencer &amp; coupon performance</h2></div><Ranked empty="No influencer or coupon sales in this period." rows={ranking.coupons.map(p=>({...p,value:p.count,formatted:p.count+' bills',detail:money(p.amount)+' billed · '+money(p.discount)+' coupon discounts'}))}/></section>
        </div>
        <section className={card+' flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'}><div><h2 className={heading}>Invoice register</h2><p className={subtle}>{invoiceRows.length} total records in this period, including non-sales.</p></div><button className={btn} onClick={()=>setView('invoices')}>View invoices <ArrowRight className="h-4 w-4"/></button></section>
      </>}
      {view==='invoices'&&valid&&<section className={card+' space-y-4'}>
        <div><h2 className={heading}>Invoice register</h2><p className={subtle}>Includes estimates, cancellations and returned invoices. Only eligible sales contribute to the overview.</p></div>
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-[minmax(0,2fr)_1fr_1fr]">
          <label className="relative"><span className="sr-only">Search invoices</span><Search className="absolute left-3 top-3.5 h-4 w-4 text-stone-400"/><input className={input+' pl-9'} placeholder="Invoice, customer or cashier" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label>
          <label><span className="sr-only">Invoice status</span><select className={input} value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="all">All invoices</option><option value="sales">Included sales</option><option value="estimates">Estimates</option>{['Completed','Returned','Partially Returned','Cancelled','Converted'].map(s=><option key={s}>{s}</option>)}</select></label>
          <label><span className="sr-only">Payment method</span><select className={input} value={payment} onChange={e=>{setPayment(e.target.value);setPage(1)}}><option value="all">All payments</option>{['Cash','UPI','Card','Split','Zero-Value Invoice'].map(s=><option key={s}>{s}</option>)}</select></label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-stone-600"><span>{filtered.length} matching invoices</span><button className={btn} onClick={()=>{setSearch('');setStatus('all');setPayment('all');setPage(1)}}><RotateCcw className="h-4 w-4"/>Reset filters</button></div>
        {!list.length?<Empty text="No invoices match your filters."/>:<>
          <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-[#f5f1ec] text-xs text-stone-600"><tr>{['Invoice / date','Customer','Status','Payment','Cashier','Total'].map((h,i)=><th key={h} className={'p-3 font-semibold '+(i===5?'text-right':'')}>{h}</th>)}</tr></thead><tbody className="divide-y divide-stone-100">{list.map(({record:s,date})=><tr key={s.id}><td className="p-3"><strong className="block font-semibold">{s.invoiceNo}</strong><span className="text-xs text-stone-500">{date?dayLabel(date):s.date+' (unresolved)'}</span></td><td className="p-3">{s.customerName||'Walk-in'}</td><td className="p-3"><span className={'inline-block rounded-md px-2 py-1 text-xs font-medium '+(isSale(s)?'bg-[#f3eee7] text-[#765534]':'bg-stone-100 text-stone-600')}>{s.status}</span>{s.billingMode==='Estimate'&&<span className="ml-1 text-xs text-stone-500">Estimate</span>}</td><td className="p-3">{s.paymentMethod}</td><td className="p-3">{s.cashierName}</td><td className="p-3 text-right font-semibold tabular-nums">{money(n(s.grandTotal))}</td></tr>)}</tbody></table></div>
          <div className="space-y-2 md:hidden">{list.map(({record:s,date})=><div key={s.id} className="rounded-xl border border-stone-200 p-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><strong className="break-words text-sm">{s.invoiceNo}</strong><div className="text-xs text-stone-500">{date?dayLabel(date):s.date+' (unresolved)'}</div></div><strong className="max-w-[50%] break-words text-right text-sm tabular-nums">{money(n(s.grandTotal))}</strong></div><div className="mt-2 break-words text-sm">{s.customerName||'Walk-in'}</div><div className="mt-2 flex flex-wrap gap-2 text-xs text-stone-600"><span className="rounded-md bg-[#f3eee7] px-2 py-1">{s.status}{s.billingMode==='Estimate'?' · Estimate':''}</span><span className="py-1">{s.paymentMethod}</span><span className="py-1">{s.cashierName}</span></div></div>)}</div>
        </>}
        <div className="flex items-center justify-between gap-2"><button className={btn} disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)} aria-label="Previous invoice page"><ArrowLeft className="h-4 w-4"/></button><span className="text-xs text-stone-500">Page {currentPage} of {maxPage}</span><button className={btn} disabled={currentPage>=maxPage} onClick={()=>setPage(currentPage+1)} aria-label="Next invoice page"><ArrowRight className="h-4 w-4"/></button></div>
      </section>}
      {view==='inventory'&&<>
        <div className="flex items-center gap-2 text-sm text-stone-500"><CalendarDays className="h-4 w-4"/> Current stock snapshot · not date-filtered</div>
        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4"><Stat label="Active products" value={number(activeProducts.length)} detail={number(stockUnits)+' available units'} icon={Package}/><Stat label="Low stock" value={number(lowStock)} detail="At or below reorder threshold" icon={AlertTriangle}/><Stat label="Out of stock" value={number(outStock)} detail="Zero or negative stock" icon={ShoppingBag}/><Stat label="Stock cost estimate" value={money(stockCost)} detail="Current stock × current purchase price" icon={IndianRupee}/></div>
        <section className={card+' space-y-4'}><div><h2 className={heading}>Stock register</h2><p className={subtle}>Active products, sorted by stock level. Variants are represented by the product total.</p></div><div className="grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1fr]"><label className="relative"><span className="sr-only">Search stock</span><Search className="absolute left-3 top-3.5 h-4 w-4 text-stone-400"/><input className={input+' pl-9'} value={stockSearch} onChange={e=>{setStockSearch(e.target.value);setStockPage(1)}} placeholder="Product, SKU or barcode"/></label><label><span className="sr-only">Stock filter</span><select className={input} value={stockFilter} onChange={e=>{setStockFilter(e.target.value);setStockPage(1)}}><option value="all">All stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select></label></div><div className="text-xs text-stone-500">{stockRows.length} matching products</div>
          {stockRows.length?<div className="divide-y divide-stone-100">{stockRows.slice((currentStockPage-1)*pageSize,currentStockPage*pageSize).map(p=><div key={p.id} className="flex items-start justify-between gap-3 py-3"><div className="min-w-0"><strong className="break-words text-sm">{p.name}</strong><p className="break-words text-xs text-stone-500">{p.sku} · {p.categoryName}</p><p className="mt-1 text-xs text-stone-500">Reorder at {p.minStockThreshold} · {money(n(p.purchasePrice))}/unit</p></div><div className="shrink-0 text-right"><strong className="text-sm tabular-nums">{number(p.currentStock)} units</strong><p className={'mt-1 text-xs '+(p.currentStock<=p.minStockThreshold?'text-amber-800':'text-stone-500')}>{p.currentStock<=0?'Out of stock':p.currentStock<=p.minStockThreshold?'Low stock':'In stock'}</p></div></div>)}</div>:<Empty text="No matching stock records."/>}
          <div className="flex items-center justify-between gap-2"><button className={btn} disabled={currentStockPage<=1} onClick={()=>setStockPage(currentStockPage-1)} aria-label="Previous inventory page"><ArrowLeft className="h-4 w-4"/></button><span className="text-xs text-stone-500">Page {currentStockPage} of {stockMaxPage}</span><button className={btn} disabled={currentStockPage>=stockMaxPage} onClick={()=>setStockPage(currentStockPage+1)} aria-label="Next inventory page"><ArrowRight className="h-4 w-4"/></button></div>
        </section>
      </>}
      <footer className="flex items-start gap-2 px-1 text-xs leading-relaxed text-stone-500"><Info className="h-4 w-4 shrink-0"/>Reports use records currently loaded into the POS. They do not verify bank settlements or constitute a finalized accounting statement.</footer>
    </main>
  )
}
