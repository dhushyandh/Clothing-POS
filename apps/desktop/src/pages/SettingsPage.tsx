import React, { useEffect, useRef, useState } from 'react'
import {
  Users, UserPlus, KeyRound, Shield, Pencil, Ban, HardDrive,
  Download, Upload, AlertTriangle, CheckCircle2, X, Store,
  Printer, Save, RefreshCw, Tag, ChevronRight, CreditCard,
  Smartphone, FileText, Search, Lock, Info, Check, Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePosStore, type StaffMember, type StoreSettings } from '../stores/posStore'
import { useAuthStore } from '../stores/authStore'
import { apiRequest } from '../services/api/apiClient'
import alanLogoImg from '../assets/alan-logo.png'

interface SettingsPageProps { onTestPrint: () => void }
type Tab = 'identity' | 'payment' | 'printers' | 'security' | 'data'
type PrinterDevice = { name: string; isDefault: boolean; status: number; displayName?: string }

const tabs = [
  { id: 'identity', label: 'Store profile', short: 'Store', icon: Store, desc: 'Business and receipt details' },
  { id: 'payment', label: 'Payments & billing', short: 'Billing', icon: CreditCard, desc: 'UPI and discount controls' },
  { id: 'printers', label: 'Printers & labels', short: 'Printers', icon: Printer, desc: 'Thermal receipts and barcodes' },
  { id: 'security', label: 'Users & access', short: 'Users', icon: Users, desc: 'Staff profiles and credentials' },
  { id: 'data', label: 'Data & backup', short: 'Data', icon: HardDrive, desc: 'Local export and recovery' },
] as const

const input = 'w-full min-w-0 min-h-12 rounded-xl border border-[#ded8cf] bg-[#faf9f7] px-3 py-2.5 text-base text-[#24201d] outline-none focus:bg-white focus:border-[#a57a48] focus:ring-2 focus:ring-[#b9966d]/30 disabled:opacity-50'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#ded8cf] bg-white px-3.5 py-2 text-sm font-semibold text-[#39312b] hover:bg-[#f7f4ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#99754e] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer'
const primary = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#24201d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#40362f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#99754e] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer'
const card = 'min-w-0 rounded-2xl border border-[#e7e1d9] bg-white p-4 sm:p-5 lg:p-6'
const danger = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-45 disabled:cursor-not-allowed'

const identityKeys = ['storeName', 'storeAddress', 'storePhone', 'gstin', 'invoicePrefix', 'receiptFooter'] as const
const paymentKeys = ['upiId', 'merchantUpiName', 'requireOwnerAuthForDiscountAbove', 'defaultGst', 'roundingEnabled'] as const
const printerKeys = [
  'receiptPrinterName', 'autoPrintReceipt', 'printerWidth', 'labelPrinterName',
  'labelRollType', 'brandNameOnLabels', 'labelWidthMm', 'labelHeightMm',
  'labelsPerRow', 'gapBetweenLabelsMm', 'gapBetweenRowsMm', 'edgeMarginMm',
] as const
const backupKeys = [
  'products','sales','customers','categories','returns','purchases','vendors',
  'staff','giftSchemes','stockMovements','exchanges',
] as const

const rollPresets = [
  { name: '3 x (35 x 25 mm) · 111 mm roll', label: '3 across · 35 × 25 mm', width: 35, height: 25, count: 3, horizontal: 2, vertical: 3, margin: 1 },
  { name: '2 x (50 x 25 mm) · 104 mm roll', label: '2 across · 50 × 25 mm', width: 50, height: 25, count: 2, horizontal: 2, vertical: 3, margin: 1 },
  { name: '1 x (50 x 25 mm) · 54 mm roll', label: '1 across · 50 × 25 mm', width: 50, height: 25, count: 1, horizontal: 0, vertical: 3, margin: 2 },
  { name: '1 x (38 x 25 mm) · 42 mm roll', label: '1 across · 38 × 25 mm', width: 38, height: 25, count: 1, horizontal: 0, vertical: 3, margin: 2 },
] as const

function pickSettings(source: StoreSettings, keys: readonly (keyof StoreSettings)[]): Partial<StoreSettings> {
  return Object.fromEntries(keys.filter(k => source[k] !== undefined).map(k => [k, source[k]])) as Partial<StoreSettings>
}
function formatMoney(n: number) { return Number(n || 0).toLocaleString('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:2}) }
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="block min-w-0 space-y-1.5">
    <span className="block text-sm font-semibold text-[#39312b]">{label}</span>{children}
    {hint && <span className="block text-xs leading-relaxed text-stone-500">{hint}</span>}
  </label>
}
function SectionTitle({icon: Icon, title, description}: {icon: React.ComponentType<{className?:string}>; title:string; description?:string}) {
  return <div className="flex items-start gap-3 min-w-0">
    <div className="size-11 rounded-xl bg-[#f2e9de] text-[#805c33] shrink-0 flex items-center justify-center"><Icon className="size-5"/></div>
    <div className="min-w-0"><h2 className="font-semibold text-lg text-[#24201d] leading-tight">{title}</h2>{description && <p className="text-sm text-stone-500 mt-1 leading-relaxed">{description}</p>}</div>
  </div>
}
function Toggle({title, description, checked, onChange, disabled}: {title:string;description?:string;checked:boolean;onChange:(v:boolean)=>void;disabled?:boolean}) {
  return <label className="flex items-center gap-3 rounded-xl border border-[#e7e1d9] hover:bg-[#faf8f5] p-3.5 cursor-pointer">
    <span className="flex-1 min-w-0"><span className="block font-semibold text-sm">{title}</span>{description&&<span className="block text-xs mt-1 leading-relaxed text-stone-500">{description}</span>}</span>
    <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={e=>onChange(e.target.checked)} className="peer sr-only"/>
    <span aria-hidden="true" className="relative w-12 h-7 shrink-0 rounded-full bg-stone-300 peer-checked:bg-[#805c33] peer-focus-visible:ring-2 peer-focus-visible:ring-[#b9966d] peer-disabled:opacity-40 after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-5"/>
  </label>
}
function Modal({title, close, children, busy=false}: {title:string;close:()=>void;children:React.ReactNode;busy?:boolean}) {
  const ref=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null
    ref.current?.focus()
    const handle=(e:KeyboardEvent)=>{
      if(e.key==='Escape'&&!busy)close()
      if(e.key==='Tab'&&ref.current){
        const focusable=Array.from(ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]')).filter(el=>el.getClientRects().length>0)
        if(!focusable.length)return
        const first=focusable[0],last=focusable[focusable.length-1]
        if(e.shiftKey&&(document.activeElement===first||document.activeElement===ref.current)){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&(document.activeElement===last||document.activeElement===ref.current)){e.preventDefault();first.focus()}
      }
    }
    document.addEventListener('keydown',handle)
    return()=>{document.removeEventListener('keydown',handle);previous?.focus()}
  },[busy])
  return <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-lg max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl outline-none">
      <header className="sticky top-0 z-10 bg-[#24201d] text-white flex items-center justify-between gap-3 px-4 py-3"><h2 className="font-semibold text-lg">{title}</h2><button type="button" onClick={close} disabled={busy} aria-label="Close dialog" className="size-11 shrink-0 rounded-xl hover:bg-white/10 flex items-center justify-center disabled:opacity-50"><X className="size-5"/></button></header>
      <div className="p-4 sm:p-6">{children}</div>
    </div>
  </div>
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ onTestPrint }) => {
  const { staff, settings, updateSettings, addStaffMember, updateStaffMember, clearAllData, restoreBackup } = usePosStore()
  const { currentUser, serverAuthenticated } = useAuthStore()
  const isAdmin = currentUser?.role === 'Admin'
  const [tab,setTab] = useState<Tab>('identity')
  const [draft,setDraft] = useState<StoreSettings>(settings)
  const [saved,setSaved] = useState<Tab|null>(null)
  const [printers,setPrinters] = useState<PrinterDevice[]>([])
  const [loadingPrinters,setLoadingPrinters] = useState(false)
  const [printerError,setPrinterError] = useState('')
  const [printing,setPrinting] = useState<'receipt'|'label'|null>(null)
  const [staffSearch,setStaffSearch] = useState('')
  const [staffModal,setStaffModal] = useState<'add'|'edit'|null>(null)
  const [editingStaff,setEditingStaff] = useState<StaffMember|null>(null)
  const [staffForm,setStaffForm] = useState({name:'',username:'',role:'cashier' as 'admin'|'cashier',title:'POS Cashier',phone:'',email:''})
  const [credentialTarget,setCredentialTarget] = useState<{id:string;name:string}|null>(null)
  const [newPassword,setNewPassword] = useState('')
  const [confirmPassword,setConfirmPassword] = useState('')
  const [credentialBusy,setCredentialBusy] = useState(false)
  const [credentialError,setCredentialError] = useState('')
  const [clearOpen,setClearOpen] = useState(false)
  const [clearText,setClearText] = useState('')
  const [restoreCandidate,setRestoreCandidate] = useState<Record<string,unknown>|null>(null)
  const [restoreName,setRestoreName] = useState('')
  const [restoreText,setRestoreText] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const electron = typeof window !== 'undefined' ? (window as any).electronAPI : undefined
  const nativePrinters = typeof electron?.getPrinters === 'function'
  const setField = <K extends keyof StoreSettings,>(key:K,value:StoreSettings[K])=> {setDraft(prev=>({...prev,[key]:value}));setSaved(null)}

  useEffect(()=>{
    try{
      const raw=localStorage.getItem('alan_printer_config')||localStorage.getItem('sisqube_printer_config')
      if(raw){
        const parsed=JSON.parse(raw)
        const patch=pickSettings(parsed,printerKeys)
        if(typeof patch.brandNameOnLabels==='string'&&/sis\s*qube/i.test(patch.brandNameOnLabels))patch.brandNameOnLabels='ALAN'
        setDraft(prev=>({...prev,...patch}))
      }
    }catch{/* invalid local preference ignored */}
  },[])
  const fetchPrinters = async () => {
    if(!nativePrinters){setPrinters([]);setPrinterError('Direct printer discovery requires the ALAN desktop application.');return}
    setLoadingPrinters(true);setPrinterError('')
    try{
      const list=await electron.getPrinters()
      if(!Array.isArray(list))throw new Error('Unexpected printer response')
      setPrinters(list.filter((p:any)=>p&&typeof p.name==='string'))
    }catch{setPrinters([]);setPrinterError('Could not read installed printers. Check your connection and try again.')}
    finally{setLoadingPrinters(false)}
  }
  useEffect(()=>{if(tab==='printers')void fetchPrinters()},[tab])
  const labelRows=Math.max(1,Math.min(4,Math.trunc(draft.labelsPerRow??3)))
  const rollWidth=(draft.labelWidthMm??35)*labelRows+(draft.gapBetweenLabelsMm??2)*(labelRows-1)+(draft.edgeMarginMm??1)*2
  const printerValid = [draft.labelWidthMm??35,draft.labelHeightMm??25].every(n=>Number.isFinite(n)&&n>=10&&n<=150)
    && Number.isInteger(draft.labelsPerRow??3)&&(draft.labelsPerRow??3)>=1&&(draft.labelsPerRow??3)<=4
    && [draft.gapBetweenLabelsMm??2,draft.gapBetweenRowsMm??3,draft.edgeMarginMm??1].every(n=>Number.isFinite(n)&&n>=0&&n<=20)
  const isDirty=(keys:readonly (keyof StoreSettings)[])=>keys.some(k=>draft[k]!==settings[k])
  const saveSection=(section:'identity'|'payment'|'printers')=>{
    if(!isAdmin){toast.error('Only the owner can save settings.');return}
    let patch:Partial<StoreSettings>
    if(section==='identity'){
      if(!draft.storeName.trim()||!draft.storePhone.trim()){toast.error('Enter your store name and contact number.');return}
      if(draft.gstin.trim()&&!/^[A-Z0-9]{15}$/.test(draft.gstin.trim().toUpperCase())){toast.error('GSTIN must contain 15 letters and numbers, or be blank if not applicable.');return}
      patch={...pickSettings(draft,identityKeys),storeName:draft.storeName.trim(),gstin:draft.gstin.trim().toUpperCase(),invoicePrefix:draft.invoicePrefix.trim()}
    }else if(section==='payment'){
      if(draft.upiId?.trim()&&!/^[^\s@]+@[^\s@]+$/.test(draft.upiId.trim())){toast.error('Enter a UPI ID in name@provider format.');return}
      const threshold=draft.requireOwnerAuthForDiscountAbove??20
      if(!Number.isFinite(threshold)||threshold<0||threshold>100||!Number.isFinite(draft.defaultGst)||draft.defaultGst<0||draft.defaultGst>100){toast.error('Check GST and discount percentage.');return}
      patch={...pickSettings(draft,paymentKeys),upiId:draft.upiId?.trim()||'',merchantUpiName:draft.merchantUpiName?.trim()||'ALAN'}
    }else{
      if(!printerValid){toast.error('Check the label dimensions and gaps.');return}
      patch=pickSettings(draft,printerKeys)
      try{localStorage.setItem('alan_printer_config',JSON.stringify(patch))}
      catch{toast.error('Could not save this workstation’s printer preferences.');return}
    }
    updateSettings(patch);setDraft(prev=>({...prev,...patch}));setSaved(section);toast.success('Settings saved on this device.')
  }
  const selectPreset=(name:string)=>{
    const preset=rollPresets.find(p=>p.name===name)
    if(!preset){setField('labelRollType',name);return}
    setDraft(prev=>({...prev,labelRollType:name,labelWidthMm:preset.width,labelHeightMm:preset.height,labelsPerRow:preset.count,gapBetweenLabelsMm:preset.horizontal,gapBetweenRowsMm:preset.vertical,edgeMarginMm:preset.margin}))
    setSaved(null)
  }
  const testPrint=async(kind:'receipt'|'label')=>{
    if(printing)return
    if(kind==='label'&&!printerValid){toast.error('Check label dimensions first.');return}
    if(!nativePrinters){if(kind==='receipt'){onTestPrint()}else toast.info('Open the Windows desktop app to test a real label printer.');return}
    setPrinting(kind)
    try{
      const res=kind==='receipt' ? await electron.testPrint({printerName:draft.receiptPrinterName||undefined,widthMm:draft.printerWidth||80})
        : await electron.testPrintBarcodeLabels({printerName:draft.labelPrinterName||undefined,config:{brandName:draft.brandNameOnLabels||'ALAN',widthMm:draft.labelWidthMm??35,heightMm:draft.labelHeightMm??25,labelsPerRow:labelRows,gapBetweenLabelsMm:draft.gapBetweenLabelsMm??2,gapBetweenRowsMm:draft.gapBetweenRowsMm??3,edgeMarginMm:draft.edgeMarginMm??1}})
      if(res?.success)toast.success('Test job submitted. Check the printed output.')
      else toast.error(res?.error||'Printer did not accept the job.')
    }catch(e:any){toast.error(e?.message||'Printing failed. Check the printer.')}
    finally{setPrinting(null)}
  }
  const openStaff=(member?:StaffMember)=>{
    if(!isAdmin)return
    setEditingStaff(member||null)
    setStaffForm(member?{name:member.name,username:member.username||'',role:String(member.role).toLowerCase()==='admin'?'admin':'cashier',title:member.title||'',phone:member.phone||'',email:member.email||''}:{name:'',username:'',role:'cashier',title:'POS Cashier',phone:'',email:''})
    setStaffModal(member?'edit':'add')
  }
  const saveStaff=(e:React.FormEvent)=>{
    e.preventDefault()
    if(!isAdmin)return
    const name=staffForm.name.trim(),username=staffForm.username.trim().toLowerCase(),email=staffForm.email.trim()
    if(!name||!username){toast.error('Name and username are required.');return}
    if(staff.some(s=>s.id!==editingStaff?.id&&s.username?.toLowerCase()===username)){toast.error('This username is already used.');return}
    const values={name,username,role:staffForm.role==='admin'?'Admin' as const:'Cashier 1' as const,title:staffForm.title.trim(),phone:staffForm.phone.trim(),email}
    if(editingStaff)updateStaffMember(editingStaff.id,values)
    else addStaffMember({...values,status:'Active',lastSignIn:'—'})
    toast.success('Local staff profile saved.');setStaffModal(null)
  }
  const openCredential=(target:{id:string;name:string})=>{
    if(!isAdmin||!serverAuthenticated)return
    setCredentialTarget(target);setNewPassword('');setConfirmPassword('');setCredentialError('')
  }
  const saveCredential=async(e:React.FormEvent)=>{
    e.preventDefault()
    if(!isAdmin||!serverAuthenticated||!credentialTarget||credentialBusy)return
    if(newPassword.length<8||newPassword!==confirmPassword){setCredentialError('Use at least 8 characters and matching passwords.');return}
    setCredentialBusy(true);setCredentialError('')
    try{
      const res=await apiRequest('/api/auth/staff-credential',{method:'POST',body:{staffId:credentialTarget.id,password:newPassword}})
      if(!res?.success){setCredentialError(res?.error||'Credential update failed.');return}
      toast.success('Server accepted the credential update. Verify the new sign-in.');setCredentialTarget(null);setNewPassword('');setConfirmPassword('')
    }catch{setCredentialError('Server unavailable. No success has been confirmed.')}
    finally{setCredentialBusy(false)}
  }
  const exportBackup=()=>{
    if(!isAdmin)return
    const state=usePosStore.getState()
    const snapshot=Object.fromEntries(backupKeys.map(key=>[key,state[key]]))
    const data={version:'1.0.0',exportedAt:new Date().toISOString(),storeName:state.settings.storeName,...snapshot,settings:state.settings}
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
    const anchor=document.createElement('a');anchor.href=url;anchor.download='alan-store-backup-'+new Date().toISOString().slice(0,10)+'.json';anchor.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000);toast.success('Local backup file generated.')
  }
  const selectBackup=async(e:React.ChangeEvent<HTMLInputElement>)=>{
    const file=e.target.files?.[0];e.target.value=''
    if(!file||!isAdmin)return
    try{
      if(file.size>50*1024*1024)throw new Error('Backup is larger than 50 MB.')
      const raw=JSON.parse(await file.text())
      if(!raw||typeof raw!=='object'||!Array.isArray(raw.products)||!Array.isArray(raw.sales))throw new Error('Select a valid ALAN backup with products and sales.')
      const clean:Record<string,unknown>={}
      for(const key of backupKeys){
        if(raw[key]===undefined)continue
        if(!Array.isArray(raw[key])||raw[key].some((entry:unknown)=>!entry||typeof entry!=='object'||Array.isArray(entry)))throw new Error('Invalid backup section: '+key)
        clean[key]=raw[key]
      }
      // Restore only known fields and preserve current machine's printer/merchant settings.
      // Staff and settings are exported for reference but not restored automatically.
      delete clean.staff
      setRestoreCandidate(clean);setRestoreName(file.name);setRestoreText('')
    }catch(err:any){toast.error(err?.message||'Cannot read backup file.')}
  }
  const confirmRestore=()=>{
    if(!isAdmin||!restoreCandidate||restoreText!=='RESTORE')return
    restoreBackup({...restoreCandidate,activeCart:[],heldBills:[],selectedCustomer:null,billDiscountPercent:0,claimedGift:null,voucherDiscountAmount:0})
    setRestoreCandidate(null);setRestoreText('');toast.success('Selected local records restored. Cloud data was not changed.')
  }
  const visibleStaff=staff.filter(s=>[s.name,s.username,s.role,s.email].some(v=>String(v||'').toLowerCase().includes(staffSearch.toLowerCase().trim())))
  const printerOption=(value:string|undefined)=>value&&!printers.some(p=>p.name===value)?<option value={value}>{value} (saved, not detected)</option>:null
  const saveAction=(section:'identity'|'payment'|'printers',keys:readonly(keyof StoreSettings)[])=>(
    <div className="flex flex-col sm:flex-row sm:justify-end items-stretch sm:items-center gap-2 pt-2">
      {isDirty(keys)&&<span className="text-sm text-[#805c33] sm:mr-auto">Unsaved changes</span>}
      <button type="button" disabled={!isAdmin} className={button} onClick={()=>{setDraft(prev=>({...prev,...pickSettings(settings,keys)}));setSaved(null)}}>Reset changes</button>
      <button type="button" disabled={!isAdmin||(section==='printers'&&!printerValid)} className={primary} onClick={()=>saveSection(section)}>{saved===section?<Check className="size-4"/>:<Save className="size-4"/>}{saved===section?'Saved':'Save changes'}</button>
    </div>
  )

  return <div className="w-full min-w-0 max-w-[1500px] mx-auto px-3 sm:px-6 xl:px-8 py-4 sm:py-6 pb-28 md:pb-8 text-[#24201d] bg-[#F6F2EC]">
    <input ref={fileRef} type="file" accept=".json,application/json" onChange={selectBackup} className="hidden"/>
    <header className="flex flex-wrap justify-between items-center gap-3 mb-5 sm:mb-7">
      <div><h1 className="text-2xl sm:text-[32px] tracking-tight font-bold">Settings</h1><p className="text-sm mt-1.5 text-stone-600">Manage your store, payments, devices and local data.</p></div>
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[#e7e1d9] bg-white"><img src={alanLogoImg} alt="ALAN" className="w-8 h-9 object-contain"/><div><p className="text-sm font-semibold">{currentUser?.name||'Store session'}</p><p className="text-xs text-stone-500">{isAdmin?'Owner / admin':'Staff'} · {serverAuthenticated?'Online session':'Local session'}</p></div></div>
    </header>
    {!isAdmin&&<div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 p-3 flex items-center gap-2 text-sm"><Lock className="size-4 shrink-0"/>Owner access is required to change settings.</div>}
    <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[248px_minmax(0,1fr)] gap-4 lg:gap-6">
      <nav aria-label="Settings sections" className="min-w-0 lg:sticky lg:top-3 lg:self-start">
        <div className="grid grid-cols-5 gap-1 p-1.5 bg-white rounded-2xl border border-[#e7e1d9] lg:grid-cols-1 lg:gap-1.5 lg:p-2">
          {tabs.map(({id,label,short,icon:Icon,desc})=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>setTab(id)} className={'min-w-0 flex flex-col lg:flex-row lg:justify-start lg:text-left items-center justify-center gap-1 lg:gap-3 rounded-xl min-h-14 lg:min-h-16 px-0.5 lg:px-3 py-2 font-semibold transition focus-visible:outline-2 focus-visible:outline-[#b9966d] '+(tab===id?'bg-[#24201d] text-white':'text-stone-600 hover:bg-[#f7f3ed]')}>
            <Icon className="size-5 shrink-0"/><span className="text-[11px] min-[390px]:text-xs lg:hidden">{short}</span><span className="hidden lg:block flex-1 min-w-0"><span className="block text-sm">{label}</span><span className={'block font-normal text-xs mt-0.5 '+(tab===id?'text-[#ddd0bf]':'text-stone-500')}>{desc}</span></span><ChevronRight className="hidden lg:block size-4 shrink-0"/>
          </button>)}
        </div>
      </nav>
      <main className="min-w-0 space-y-4 lg:space-y-5">

        {tab==='identity'&&<>
          <section className={card+' space-y-5'}>
            <SectionTitle icon={Store} title="Store profile" description="Details printed on your ALAN receipts and invoices."/>
            <div className="flex items-center gap-4 p-3 sm:p-4 rounded-xl border border-[#e7e1d9] bg-[#faf8f5]">
              <div className="bg-white border border-[#e7e1d9] rounded-xl w-16 h-20 flex items-center justify-center shrink-0 p-2"><img src={alanLogoImg} alt="ALAN store logo" className="max-h-full max-w-full object-contain"/></div><div className="min-w-0"><h3 className="font-semibold">ALAN brand logo</h3><p className="text-sm text-stone-500 mt-1">The existing receipt logo is retained.</p></div>
            </div>
            <fieldset disabled={!isAdmin} className="min-w-0 grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Store name"><input className={input} value={draft.storeName} onChange={e=>setField('storeName',e.target.value)} required/></Field>
              <Field label="Contact number"><input className={input} type="tel" inputMode="tel" value={draft.storePhone} onChange={e=>setField('storePhone',e.target.value)}/></Field>
              <Field label="GSTIN" hint="Leave blank if not applicable."><input className={input+' uppercase font-mono'} maxLength={15} value={draft.gstin} onChange={e=>setField('gstin',e.target.value.toUpperCase())}/></Field>
              <Field label="Invoice prefix"><input className={input+' font-mono'} value={draft.invoicePrefix} onChange={e=>setField('invoicePrefix',e.target.value)}/></Field>
              <div className="md:col-span-2"><Field label="Store address"><textarea rows={3} className={input+' resize-y'} value={draft.storeAddress} onChange={e=>setField('storeAddress',e.target.value)}/></Field></div>
              <div className="md:col-span-2"><Field label="Receipt footer"><textarea rows={3} className={input+' resize-y'} value={draft.receiptFooter} onChange={e=>setField('receiptFooter',e.target.value)}/></Field></div>
            </fieldset>
            {saveAction('identity',identityKeys)}
          </section>
          <section className={card}><SectionTitle icon={FileText} title="Receipt identity preview" description="A text preview, not a calibrated print sample."/><div className="mx-auto mt-5 max-w-[300px] border border-stone-200 bg-white p-4 text-center shadow-sm text-sm font-mono"><img src={alanLogoImg} alt="ALAN" className="h-16 w-auto mx-auto object-contain"/><p className="mt-2 font-bold text-lg break-words">{draft.storeName||'ALAN'}</p><p className="text-xs break-words">{draft.storeAddress}</p><p className="text-xs break-all">{draft.storePhone}</p>{draft.gstin&&<p className="text-xs break-all">GSTIN: {draft.gstin}</p>}<div className="my-3 border-t border-dashed border-stone-700"/><p className="font-bold">SALES RECEIPT</p><p className="text-xs mt-1 break-all">Invoice: {draft.invoicePrefix}000001</p><div className="my-3 border-t border-dashed border-stone-700"/><p className="text-xs whitespace-pre-wrap break-words">{draft.receiptFooter}</p></div></section>
        </>}

        {tab==='payment'&&<>
          <section className={card+' space-y-5'}>
            <SectionTitle icon={Smartphone} title="UPI payment" description="The payable amount is included in the checkout QR. Verify the actual payment before finalizing."/>
            <fieldset disabled={!isAdmin} className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
              <Field label="Merchant UPI ID" hint="Use the store's real receiving account."><input className={input+' font-mono'} value={draft.upiId||''} placeholder="merchant@provider" onChange={e=>setField('upiId',e.target.value)} autoCapitalize="none"/></Field>
              <Field label="Merchant display name"><input className={input} value={draft.merchantUpiName??'ALAN'} onChange={e=>setField('merchantUpiName',e.target.value)}/></Field>
            </fieldset>
            <div className="flex gap-2 bg-[#f7f3ed] p-3 rounded-xl text-sm text-stone-600"><Info className="size-5 text-[#805c33] shrink-0"/>A configured UPI ID does not automatically verify payments. Cashiers must confirm receipt in the merchant app.</div>
          </section>
          <section className={card+' space-y-5'}>
            <SectionTitle icon={CreditCard} title="Billing preferences" description="Defaults and manual discount controls."/>
            <fieldset disabled={!isAdmin} className="min-w-0 grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Default GST (%)" hint="Product-specific tax rates may override this default."><input type="number" min={0} max={100} step="0.01" inputMode="decimal" value={draft.defaultGst} onChange={e=>setField('defaultGst',Number(e.target.value))} className={input}/></Field>
              <Field label="Require owner approval above (%)" hint="Client-side manual-discount threshold. Backend enforcement must be configured separately."><input type="number" min={0} max={100} value={draft.requireOwnerAuthForDiscountAbove??20} onChange={e=>setField('requireOwnerAuthForDiscountAbove',Number(e.target.value))} className={input}/></Field>
              <div className="md:col-span-2"><Toggle title="Round final bill to nearest rupee" description="Applies the existing rounding preference at checkout." checked={draft.roundingEnabled} onChange={v=>setField('roundingEnabled',v)} disabled={!isAdmin}/></div>
            </fieldset>
            {saveAction('payment',paymentKeys)}
          </section>
        </>}

        {tab==='printers'&&<>
          <section className={card+' space-y-4'}>
            <div className="flex flex-wrap justify-between items-center gap-3"><SectionTitle icon={Printer} title="Printer connection" description={nativePrinters?'Discover installed system printers on this workstation.':'Direct USB printing requires the desktop application.'}/><button type="button" className={button} onClick={fetchPrinters} disabled={!nativePrinters||loadingPrinters}><RefreshCw className={'size-4 '+(loadingPrinters?'animate-spin':'')}/>Refresh devices</button></div>
            {printerError?<p role="status" className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-3 text-sm">{printerError}</p>:<div className="flex flex-wrap gap-2 items-center"><span className="rounded-full px-3 py-1.5 bg-[#f2e9de] text-[#805c33] text-xs font-semibold">{loadingPrinters?'Checking…':printers.length+' installed printer'+(printers.length===1?'':'s')}</span><span className="text-xs text-stone-500">Installed does not guarantee the physical printer is online.</span></div>}
          </section>
          <section className={card+' space-y-5'}>
            <SectionTitle icon={FileText} title="Thermal receipt printer" description="Select the printer and paper width used at checkout."/>
            <fieldset disabled={!isAdmin} className="space-y-4 min-w-0">
              <Field label="Receipt printer"><select className={input} value={draft.receiptPrinterName||''} onChange={e=>setField('receiptPrinterName',e.target.value)}><option value="">Use print dialog</option>{printerOption(draft.receiptPrinterName)}{printers.map(p=><option key={p.name} value={p.name}>{p.displayName||p.name}{p.isDefault?' (Default)':''}</option>)}</select></Field>
              <div><p className="text-sm font-semibold mb-2">Receipt roll width</p><div className="grid grid-cols-2 gap-2">
                {([58,80] as const).map(width=><button type="button" aria-pressed={draft.printerWidth===width} key={width} onClick={()=>setField('printerWidth',width)} className={'min-h-32 rounded-xl border p-3 flex flex-col items-center gap-2 text-center '+(draft.printerWidth===width?'border-[#a57a48] ring-1 ring-[#a57a48] bg-[#faf5ed]':'border-[#e7e1d9] bg-white')}><div className="h-12 bg-white border border-stone-300 rounded-t px-2 pt-2 space-y-1.5" style={{width:width===58?38:52}}>{[1,2,3].map(n=><div key={n} className="h-0.5 bg-stone-700"/>)}</div><span className="font-bold">{width} mm</span><span className="text-xs text-stone-500">{width===58?'Compact':'Standard'}</span></button>)}
              </div></div>
              <Toggle title="Auto-print receipt after checkout" description="Saved preference; confirm your current billing integration uses it." checked={draft.autoPrintReceipt!==false} onChange={v=>setField('autoPrintReceipt',v)} disabled={!isAdmin}/>
            </fieldset>
            <button type="button" className={button+' w-full sm:w-auto'} disabled={printing!==null} onClick={()=>void testPrint('receipt')}><Printer className="size-4"/>{printing==='receipt'?'Sending test…':nativePrinters?'Test receipt print':'Open receipt print dialog'}</button>
            <details className="rounded-xl border border-[#e7e1d9] p-3"><summary className="font-semibold text-sm cursor-pointer py-2">Printer troubleshooting</summary><ol className="text-sm text-stone-600 list-decimal pl-5 pt-2 space-y-2"><li>Power on the printer and connect the USB cable.</li><li>Install the manufacturer's Windows printer driver.</li><li>Check Windows Settings → Bluetooth &amp; devices → Printers &amp; scanners.</li><li>Refresh devices, select your printer and send a test job.</li><li>Select the actual paper width; verify margins and barcode readability on the printed receipt.</li></ol></details>
          </section>
          <section className={card+' space-y-5'}>
            <SectionTitle icon={Tag} title="Barcode label printer" description="Choose a label roll and fine-tune spacing."/>
            <fieldset disabled={!isAdmin} className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
              <Field label="Label printer"><select className={input} value={draft.labelPrinterName||''} onChange={e=>setField('labelPrinterName',e.target.value)}><option value="">Use print dialog</option>{printerOption(draft.labelPrinterName)}{printers.map(p=><option key={p.name} value={p.name}>{p.displayName||p.name}{p.isDefault?' (Default)':''}</option>)}</select></Field>
              <Field label="Label roll preset"><select className={input} value={draft.labelRollType||rollPresets[0].name} onChange={e=>selectPreset(e.target.value)}>{rollPresets.map(p=><option key={p.name} value={p.name}>{p.label}</option>)}<option value="Custom Size">Custom size</option>{draft.labelRollType&&!rollPresets.some(p=>p.name===draft.labelRollType)&&draft.labelRollType!=='Custom Size'&&<option value={draft.labelRollType}>{draft.labelRollType}</option>}</select></Field>
              <div className="md:col-span-2"><Field label="Brand printed on labels"><input className={input} value={draft.brandNameOnLabels??'ALAN'} onChange={e=>setField('brandNameOnLabels',e.target.value)}/></Field></div>
              <div className="md:col-span-2">
                <details open={draft.labelRollType==='Custom Size'?true:undefined} className="rounded-xl border border-[#e7e1d9] p-3">
                  <summary className="cursor-pointer font-semibold text-sm py-2">Advanced label dimensions</summary>
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
                    {([{key:'labelWidthMm',label:'Width (mm)',min:10,max:150,fallback:35},{key:'labelHeightMm',label:'Height (mm)',min:10,max:150,fallback:25},{key:'labelsPerRow',label:'Labels per row',min:1,max:4,fallback:3},{key:'gapBetweenLabelsMm',label:'Horizontal gap',min:0,max:20,fallback:2},{key:'gapBetweenRowsMm',label:'Vertical gap',min:0,max:20,fallback:3},{key:'edgeMarginMm',label:'Edge margin',min:0,max:20,fallback:1}] as const).map(v=><Field key={v.key} label={v.label}><input className={input+' font-mono'} type="number" inputMode="decimal" min={v.min} max={v.max} step={v.key==='labelsPerRow'?1:0.1} value={draft[v.key]??v.fallback} onChange={e=>{setDraft(prev=>({...prev,[v.key]:Number(e.target.value),labelRollType:'Custom Size'}));setSaved(null)}}/></Field>)}
                  </div>
                </details>
              </div>
            </fieldset>
            <div className="rounded-xl bg-[#f4f0ea] p-3 sm:p-4">
              <div className="flex items-center justify-between gap-2 flex-wrap mb-3"><h3 className="text-sm font-semibold">Roll layout preview</h3><span className="text-xs text-stone-500">{labelRows} across · {Number(rollWidth.toFixed(2))} mm calculated roll</span></div>
              <div className="grid gap-1.5 max-w-md mx-auto" style={{gridTemplateColumns:'repeat('+labelRows+', minmax(0,1fr))'}}>
                {Array.from({length:labelRows*2},(_,i)=><div key={i} className="min-w-0 rounded-md border border-stone-300 bg-white p-1.5 sm:p-2 flex flex-col justify-center text-center" style={{aspectRatio:Math.max(0.33,Math.min(4,(draft.labelWidthMm||35)/(draft.labelHeightMm||25)))}}>
                  <span className="text-[9px] sm:text-xs font-bold truncate">{draft.brandNameOnLabels||'ALAN'}</span><div aria-hidden="true" className="h-5 sm:h-7 my-1" style={{background:'repeating-linear-gradient(90deg,#1c1917 0px,#1c1917 2px,#fff 2px,#fff 4px,#1c1917 4px,#1c1917 5px,#fff 5px,#fff 8px)'}}/><span className="text-[9px] text-stone-500">Label {i+1}</span>
                </div>)}
              </div><p className="mt-3 text-xs text-stone-500 text-center">Illustrative layout; not a scannable barcode or calibrated print.</p>
            </div>
            {!printerValid&&<p role="alert" className="text-sm text-rose-700">Enter valid dimensions and gaps before saving or printing.</p>}
            <button type="button" className={button+' w-full sm:w-auto'} disabled={printing!==null||!nativePrinters||!printerValid} onClick={()=>void testPrint('label')}><Tag className="size-4"/>{printing==='label'?'Sending test…':'Print test labels'}</button>
            {!nativePrinters&&<p className="text-xs text-stone-500">Label test printing is available in the desktop application.</p>}
            {saveAction('printers',printerKeys)}
          </section>
        </>}

        {tab==='security'&&<>
          <section className={card+' space-y-4'}>
            <div className="flex flex-wrap gap-3 items-center justify-between"><SectionTitle icon={Users} title="Staff profiles" description="Manage the workstation's local staff directory."/><button type="button" disabled={!isAdmin} className={primary} onClick={()=>openStaff()}><UserPlus className="size-4"/>Add profile</button></div>
            <div className="rounded-xl bg-[#f7f3ed] p-3 text-sm text-stone-600 flex gap-2"><Info className="size-5 shrink-0 text-[#805c33]"/><span>Creating or editing a local profile does not provision or deactivate a server login. Server account management remains separate.</span></div>
            <div className="relative"><Search className="size-5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"/><input aria-label="Search staff profiles" placeholder="Search staff" value={staffSearch} onChange={e=>setStaffSearch(e.target.value)} className={input+' pl-10'}/></div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {visibleStaff.length===0&&<div className="p-8 text-center text-sm text-stone-500 border border-dashed rounded-xl">No profiles found.</div>}
              {visibleStaff.map(s=>{
                const admin=String(s.role).toLowerCase()==='admin'
                const isCurrent=s.id===currentUser?.id
                return <article key={s.id} className="min-w-0 rounded-xl border border-[#e7e1d9] p-3.5 space-y-3">
                  <div className="flex gap-3 items-start"><div className="size-11 bg-[#eee5d9] text-[#805c33] rounded-full shrink-0 flex items-center justify-center font-bold">{s.name.slice(0,1).toUpperCase()}</div><div className="min-w-0 flex-1"><p className="font-semibold break-words">{s.name}{isCurrent&&<span className="ml-2 text-xs text-[#805c33]">You</span>}</p><p className="text-xs text-stone-500 mt-1 break-all">{s.username||s.email||'No username'}</p></div><span className={'shrink-0 px-2 py-1 rounded-full text-xs font-semibold '+(s.status==='Active'?'bg-[#f2e9de] text-[#79552c]':'bg-stone-100 text-stone-500')}>{s.status}</span></div>
                  <p className="text-sm text-stone-600">{admin?'Administrator':s.title||'Cashier'}</p><p className="text-xs text-stone-500">Last sign-in: {s.lastSignIn||'Not recorded'}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={!isAdmin} className={button+' flex-1'} onClick={()=>openStaff(s)}><Pencil className="size-4"/>Edit</button>
                    {!admin&&!isCurrent&&<button type="button" disabled={!isAdmin} className={button+' flex-1'} onClick={()=>{updateStaffMember(s.id,{status:s.status==='Active'?'Inactive':'Active'});toast.success('Local staff status updated.')}}><Ban className="size-4"/>{s.status==='Active'?'Deactivate':'Activate'}</button>}
                    {isCurrent&&isAdmin&&<button type="button" disabled={!serverAuthenticated} className={button+' flex-1'} onClick={()=>openCredential({id:s.id,name:s.name})}><KeyRound className="size-4"/>Password</button>}
                  </div>
                </article>
              })}
            </div>
          </section>
          <section className={card+' space-y-4'}>
            <SectionTitle icon={Shield} title="Account credentials" description="Use the online administrator session to update your own ALAN account password."/>
            <div className="flex flex-wrap justify-between gap-3 items-center p-3 rounded-xl border border-[#e7e1d9]"><div className="min-w-0"><p className="font-semibold text-sm break-words">{currentUser?.name||'Not signed in'}</p><p className="text-xs text-stone-500 break-all">{currentUser?.email}</p></div><button type="button" disabled={!isAdmin||!serverAuthenticated||!currentUser} className={button} onClick={()=>{if(currentUser)openCredential({id:currentUser.id,name:currentUser.name})}}><KeyRound className="size-4"/>Set password</button></div>
            {!serverAuthenticated&&<p className="text-sm text-amber-900">An online session is required for credential changes.</p>}
            <p className="text-xs text-stone-500">For other staff, use a verified server account administration flow. Local IDs cannot prove that a server account exists.</p>
          </section>
        </>}

        {tab==='data'&&<>
          <section className={card+' space-y-5'}>
            <SectionTitle icon={HardDrive} title="Local backup" description="Export a JSON snapshot of records currently stored on this device."/>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[{label:'Products',value:usePosStore.getState().products.length},{label:'Sales',value:usePosStore.getState().sales.length},{label:'Customers',value:usePosStore.getState().customers.length}].map(v=><div key={v.label} className="rounded-xl border border-[#e7e1d9] bg-[#faf8f5] p-3"><p className="text-xs text-stone-500">{v.label}</p><p className="font-bold text-2xl mt-1 tabular-nums">{v.value}</p></div>)}
            </div>
            <p className="text-sm text-stone-600">Backups can contain customer contact details and sales information. Keep them in a secure location. This export is not a complete Neon database backup and does not include server-only coupon records.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2"><button type="button" disabled={!isAdmin} onClick={exportBackup} className={primary}><Download className="size-5"/>Export backup</button><button type="button" disabled={!isAdmin} onClick={()=>fileRef.current?.click()} className={button}><Upload className="size-5"/>Restore from file</button></div>
          </section>
          <section className="rounded-2xl border border-rose-200 bg-white p-4 sm:p-6 space-y-4">
            <SectionTitle icon={AlertTriangle} title="Clear local transaction data" description="Removes local products, sales, carts, stock movements, returns, exchanges and purchases."/>
            <p className="text-sm text-rose-800 rounded-xl bg-rose-50 p-3">This does not erase the cloud database, customers, staff, or settings. Cloud synchronization may restore records later. Export a backup first.</p>
            <button type="button" disabled={!isAdmin} className={danger} onClick={()=>{setClearText('');setClearOpen(true)}}><Trash2 className="size-4"/>Clear local data</button>
          </section>
        </>}
      </main>
    </div>

    {staffModal&&<Modal title={staffModal==='edit'?'Edit local profile':'Add local profile'} close={()=>setStaffModal(null)}>
      <form onSubmit={saveStaff} className="space-y-4">
        <Field label="Full name"><input required className={input} value={staffForm.name} onChange={e=>setStaffForm({...staffForm,name:e.target.value})}/></Field>
        <Field label="Username"><input required className={input} value={staffForm.username} onChange={e=>setStaffForm({...staffForm,username:e.target.value})}/></Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><Field label="Local role"><select disabled={editingStaff?.id===currentUser?.id} className={input} value={staffForm.role} onChange={e=>setStaffForm({...staffForm,role:e.target.value as 'admin'|'cashier'})}><option value="cashier">Cashier</option><option value="admin">Administrator</option></select></Field><Field label="Title"><input className={input} value={staffForm.title} onChange={e=>setStaffForm({...staffForm,title:e.target.value})}/></Field></div>
        <Field label="Mobile number"><input type="tel" className={input} value={staffForm.phone} onChange={e=>setStaffForm({...staffForm,phone:e.target.value})}/></Field>
        <Field label="Email (optional)"><input type="email" className={input} value={staffForm.email} onChange={e=>setStaffForm({...staffForm,email:e.target.value})}/></Field>
        <p className="text-xs text-stone-500">This creates or updates a local staff record, not a server login account.</p>
        <div className="grid grid-cols-2 gap-2"><button type="button" className={button} onClick={()=>setStaffModal(null)}>Cancel</button><button type="submit" className={primary}>Save profile</button></div>
      </form>
    </Modal>}
    {credentialTarget&&<Modal title="Set account password" close={()=>{setCredentialTarget(null);setNewPassword('');setConfirmPassword('')}} busy={credentialBusy}>
      <form onSubmit={saveCredential} className="space-y-4"><p className="text-sm text-stone-600 break-words">Update credentials for {credentialTarget.name} using the existing authenticated server endpoint.</p><Field label="New password" hint="At least 8 characters."><input type="password" minLength={8} required autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} className={input}/></Field><Field label="Confirm password"><input type="password" required autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className={input}/></Field>{credentialError&&<p role="alert" className="text-sm text-rose-700">{credentialError}</p>}<button type="submit" disabled={credentialBusy} className={primary+' w-full'}>{credentialBusy?'Updating…':'Update password'}</button></form>
    </Modal>}
    {clearOpen&&<Modal title="Clear local data?" close={()=>setClearOpen(false)}>
      <div className="space-y-4"><p className="text-sm text-rose-800 bg-rose-50 p-3 rounded-xl">This removes local transaction and inventory records. It is not a permanent cloud database reset.</p><Field label="Type CLEAR to confirm"><input className={input+' font-mono'} value={clearText} onChange={e=>setClearText(e.target.value)} placeholder="CLEAR"/></Field><div className="grid grid-cols-2 gap-2"><button type="button" className={button} onClick={()=>setClearOpen(false)}>Cancel</button><button type="button" className={danger} disabled={clearText!=='CLEAR'||!isAdmin} onClick={()=>{if(!isAdmin||clearText!=='CLEAR')return;clearAllData();setClearOpen(false);setClearText('');toast.success('Local records cleared.')}}>Clear data</button></div></div>
    </Modal>}
    {restoreCandidate&&<Modal title="Restore local records?" close={()=>setRestoreCandidate(null)}>
      <div className="space-y-4"><p className="text-sm break-all font-semibold">{restoreName}</p><p className="text-sm text-rose-800 bg-rose-50 p-3 rounded-xl">This replaces local records included in the file and clears active/held bills. It does not restore staff credentials, printer settings, merchant settings or server data. Export your current backup first.</p><Field label="Type RESTORE to confirm"><input className={input+' font-mono'} value={restoreText} onChange={e=>setRestoreText(e.target.value)} placeholder="RESTORE"/></Field><div className="grid grid-cols-2 gap-2"><button type="button" className={button} onClick={()=>setRestoreCandidate(null)}>Cancel</button><button type="button" className={primary} disabled={restoreText!=='RESTORE'||!isAdmin} onClick={confirmRestore}>Restore records</button></div></div>
    </Modal>}
  </div>
}
