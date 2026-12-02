/* eslint-disable react/no-unknown-property */
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import styled from 'styled-components'
import { Canvas, useThree } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import { useAdminAuth } from './AdminAuthProvider'
import { getAdminAuthHeaders } from '../services/adminAuth'
import { reservoirCapacities } from '../services/reservoirCapacities'
import { exceedsKilograms, formatNumber, formatTonnes, kilogramsToTonnes, subtractKilograms, sumKilograms, tonnesToKilograms } from '../services/reservoirUnits'
import ReservoirDeclarations from './ReservoirDeclarations'

const format = formatNumber
const percent = (tank) => Number(tank.capacity) ? Number(tank.balance) / Number(tank.capacity) * 100 : 0
const statusColor = (value) => value >= 95 ? '#ef626d' : value >= 80 ? '#e5ad55' : '#22b998'
const blankTank = { number: '', section: '', capacity: '' }
const blankMovement = { quantity: '', declarationNumber: '', declarationYear: '' }
const declarationDetails = [
  ['exporter', 'Exp'], ['importer', 'Imp'], ['registrationDate', 'რეგისტრაციის თარიღი', 'date'],
  ['declarant', 'დეკლარანტი'], ['declarantId', 'დეკლარანტის ID'],
  ['warehouse', 'საბაჟო საწყობი'], ['warehouseId', 'საბაჟო საწყობის ID'],
  ['country', 'გამომგზავნი ქვეყანა'], ['goods', 'საქონელი'], ['goodsCode', 'საქონლის კოდი'],
  ['storageDays', 'დასაწყობების დღეები', 'number'],
]

async function request(options = {}) {
  const response = await fetch('/api/reservoirs', {
    ...options,
    headers: { ...getAdminAuthHeaders(), ...options.headers },
  })
  let data
  try {
    data = await response.json()
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    throw new Error('სერვერიდან არასწორი პასუხი მივიღეთ. გთხოვთ, სცადოთ ხელახლა.')
  }
  if (!response.ok) throw new Error(data.error || 'მონაცემების მიღება ვერ მოხერხდა')
  return data
}

function TankModel({ tank, index, columns, selected, showLabel, onSelect }) {
  const level = percent(tank) / 100
  const color = statusColor(level * 100)
  const x = (index % columns - (columns - 1) / 2) * 3.2
  const z = Math.floor(index / columns) * 3.2
  return (
    <group position={[x, 0, z]} onClick={(event) => { event.stopPropagation(); onSelect(tank) }}>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[2.5, 0.2, 2.5]} />
        <meshStandardMaterial color={selected ? '#b9e8dc' : '#e5ecf0'} />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.8, 0.8, 2, 32, 1, true]} />
        <meshStandardMaterial color='#cad6dd' metalness={0.3} roughness={0.5} side={2} transparent opacity={0.65} />
      </mesh>
      <mesh position={[0, 0.17 + level, 0]}>
        <cylinderGeometry args={[0.74, 0.74, Math.max(level * 2, 0.01), 32]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 2.18, 0]} castShadow>
        <cylinderGeometry args={[0.83, 0.83, 0.12, 32]} />
        <meshStandardMaterial color='#f3f8fa' metalness={0.3} roughness={0.5} />
      </mesh>
      {showLabel && <Html position={[0, 2.6, 0]} center>
        <TankLabel type='button' onClick={() => onSelect(tank)}>
          № {tank.number}<small>{format(level * 100, 0)}%</small>
        </TankLabel>
      </Html>}
    </group>
  )
}

function TankScene({ tanks, selectedId, onSelect }) {
  const columns = Math.max(1, Math.ceil(Math.sqrt(tanks.length)))
  const rows = Math.ceil(tanks.length / columns)
  const size = Math.max(columns, rows) * 3.2 + 5
  return (
    <Canvas orthographic camera={{ position: [18, 22, 24], zoom: 20, near: 0.1, far: 500 }} shadows>
      <color attach='background' args={['#edf2f6']} />
      <FitScene size={size} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[5, 18, 10]} intensity={1.4} castShadow />
      <Suspense fallback={null}>
        <group position={[0, 0, -(rows - 1) * 1.6]}>
          {tanks.map((tank, index) => (
            <TankModel key={tank.id} tank={tank} index={index} columns={columns} selected={tank.id === selectedId} showLabel={tanks.length <= 4 || tank.id === selectedId} onSelect={onSelect} />
          ))}
        </group>
      </Suspense>
      <OrbitControls enablePan enableZoom minPolarAngle={0.2} maxPolarAngle={Math.PI / 2.1} />
    </Canvas>
  )
}

function FitScene({ size }) {
  const { camera, size: viewport } = useThree()
  useEffect(() => {
    camera.zoom = Math.min(86.12, Math.min(viewport.width, viewport.height) / (size * 0.8))
    camera.position.set(18, 22, 24)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }, [camera, size, viewport.width, viewport.height])
  return null
}

function Modal({ children, onClose, labelledBy, alert = false }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return (
    <Dialog ref={ref} role={alert ? 'alertdialog' : undefined} aria-labelledby={labelledBy} onCancel={(event) => { event.preventDefault(); onClose() }}>
      {children}
    </Dialog>
  )
}

export default function TankFarm3D() {
  const { authReady, isAuthenticated } = useAdminAuth()
  if (!authReady) return <Page><Hint>იტვირთება...</Hint></Page>
  if (!isAuthenticated) return <Page><Hint>რეზერვუარების სანახავად საჭიროა ადმინისტრატორის ავტორიზაცია.</Hint></Page>
  return <TankFarmDashboard />
}

function TankFarmDashboard() {
  const { isAuthenticated } = useAdminAuth()
  const [activeTab, setActiveTab] = useState('reservoirs')
  const tabRefs = useRef({})
  const [data, setData] = useState({ reservoirs: [], movements: [] })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [modal, setModal] = useState('')
  const [tankForm, setTankForm] = useState(blankTank)
  const [movementForm, setMovementForm] = useState(blankMovement)
  const [modalError, setModalError] = useState('')
  const [limitError, setLimitError] = useState('')
  const [declarations, setDeclarations] = useState([])
  const [capacities, setCapacities] = useState({})
  const [fileErrors, setFileErrors] = useState([])
  const [capacitiesConfirmed, setCapacitiesConfirmed] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const result = await request()
      setData(result)
      setLoaded(true)
      setError('')
    } catch (loadError) {
      setError(loadError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const visible = data.reservoirs.filter((tank) => tank.number.toLowerCase().includes(search.trim().toLowerCase()))
  const selected = visible.find((tank) => tank.id === selectedId) || visible[0]
  const newTankNumbers = useMemo(() => [...new Set(declarations.map((entry) => entry.tankNumber.trim()))]
    .filter((number) => number && !data.reservoirs.some((tank) => tank.number === number)), [declarations, data.reservoirs])
  const capacity = sumKilograms(data.reservoirs.map((tank) => tank.capacity))
  const balance = sumKilograms(data.reservoirs.map((tank) => tank.balance))

  const closeModal = () => { setModal(''); setModalError(''); setMovementForm(blankMovement); setDeclarations([]); setCapacities({}); setFileErrors([]); setCapacitiesConfirmed(false) }
  const openTank = (tank) => {
    setTankForm(tank ? { id: tank.id, number: tank.number, section: tank.section, capacity: kilogramsToTonnes(tank.capacity) } : blankTank)
    setModalError('')
    setModal(tank ? 'edit' : 'create')
  }
  const openMovement = () => {
    setMovementForm(blankMovement)
    setModalError('')
    setModal('movement')
  }

  const submit = async (event) => {
    event.preventDefault()
    setModalError('')
    if (modal === 'import') {
      if (!declarations.length || fileErrors.length) {
        setModalError('აირჩიეთ და შეამოწმეთ ყველა დეკლარაცია.')
        return
      }
      setBusy(true)
      try {
        const entries = declarations.map((entry) => {
          const number = entry.tankNumber.trim()
          const tank = data.reservoirs.find((item) => item.number === number)
          return {
            tankNumber: number, quantity: tonnesToKilograms(entry.quantityTonnes, 'წონა'),
            declarationNumber: entry.declarationNumber, declarationYear: entry.registrationDate.slice(0, 4),
            capacity: tank ? tank.capacity : tonnesToKilograms(Object.hasOwn(capacities, number) ? capacities[number] : ''),
            ...Object.fromEntries(declarationDetails.map(([key]) => [key, entry[key]])),
          }
        })
        await request({
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
          body: JSON.stringify({ action: 'import', declarations: entries }),
        })
        setSearch('')
        closeModal()
        await load()
      } catch (submitError) {
        setModalError(submitError.message)
      } finally {
        setBusy(false)
      }
      return
    }
    setBusy(true)
    try {
      const movementQuantity = modal === 'movement' ? tonnesToKilograms(movementForm.quantity, 'რაოდენობა') : null
      if (modal === 'movement' && exceedsKilograms(movementQuantity, selected.balance)) {
        setLimitError('გამოსაკლები რაოდენობა აჭარბებს არსებულ ნაშთს.')
        return
      }
      const payload = modal === 'movement'
        ? { action: 'movement', id: selected.id, direction: 'subtract', ...movementForm, quantity: movementQuantity }
        : { action: modal === 'edit' ? 'update' : 'create', ...tankForm, capacity: tonnesToKilograms(tankForm.capacity) }
      const result = await request({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify(payload),
      })
      setSelectedId(result.reservoir.id)
      closeModal()
      await load()
    } catch (submitError) {
      setModalError(submitError.message)
    } finally {
      setBusy(false)
    }
  }

  const importFiles = async (event) => {
    const files = Array.from(event.target.files || [])
    setDeclarations([])
    setCapacities({})
    setCapacitiesConfirmed(false)
    setFileErrors([])
    setModalError('')
    if (!files.length) return
    if (files.length > 50) {
      setFileErrors(['ერთდროულად შესაძლებელია არაუმეტეს 50 PDF-ის ატვირთვა.'])
      return
    }
    setBusy(true)
    try {
      const { readDeclarationPdf } = await import('../services/declarationPdf')
      const entries = []
      const errors = []
      for (const file of files) {
        try {
          const fields = await readDeclarationPdf(file)
          entries.push({ ...fields, quantityTonnes: fields.quantity ? kilogramsToTonnes(fields.quantity) : '', fileName: file.name, requiresManualTank: !fields.tankNumber })
        } catch (pdfError) {
          errors.push(`${file.name}: ${pdfError.message || 'PDF-ის წაკითხვა ვერ მოხერხდა'}`)
        }
      }
      const initialCapacities = {}
      for (const entry of entries) {
        if (Object.hasOwn(reservoirCapacities, entry.tankNumber)) {
          initialCapacities[entry.tankNumber] = String(reservoirCapacities[entry.tankNumber])
        }
      }
      setDeclarations(entries)
      setCapacities(initialCapacities)
      setFileErrors(errors)
    } catch (importError) {
      setFileErrors([importError.message || 'PDF-ის დამუშავების ჩატვირთვა ვერ მოხერხდა'])
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page>
      <TabList role='tablist' aria-label='რეზერვუარების სექციები'>
        {[['reservoirs', 'რეზერვუარების მართვა'], ['declarations', 'დეკლარაციები']].map(([key, label]) => <Tab
          key={key} ref={(node) => { tabRefs.current[key] = node }} role='tab' type='button'
          id={`tank-tab-${key}`} aria-controls={`tank-panel-${key}`} aria-selected={activeTab === key}
          tabIndex={activeTab === key ? 0 : -1} $active={activeTab === key}
          onClick={() => setActiveTab(key)}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            const next = key === 'reservoirs' ? 'declarations' : 'reservoirs'
            setActiveTab(next)
            tabRefs.current[next]?.focus()
          }}
        >{label}</Tab>)}
      </TabList>
      <div role='tabpanel' id='tank-panel-reservoirs' aria-labelledby='tank-tab-reservoirs' hidden={activeTab !== 'reservoirs'}>
      <Heading>
        <div><h1>რეზერვუარების მართვა</h1><p>რეზერვუარების ნაშთები და ოპერაციები</p></div>
        {isAuthenticated && <Button type='button' onClick={() => setModal('import')}>+ დეკლარაციების ატვირთვა</Button>}
      </Heading>
      {error && <ErrorMessage role='alert'>{error} <button type='button' onClick={load}>ხელახლა ცდა</button></ErrorMessage>}
      {!loaded && loading && <Hint>იტვირთება...</Hint>}
      {loaded && <>
      <Stats>
        <Stat><span>რეზერვუარები</span><strong>{data.reservoirs.length}</strong></Stat>
        <Stat><span>საერთო ტევადობა</span><strong>{formatTonnes(capacity)} ტ</strong></Stat>
        <Stat><span>საერთო ნაშთი</span><strong>{formatTonnes(balance)} ტ</strong></Stat>
        <Stat><span>თავისუფალი ტევადობა</span><strong>{formatTonnes(subtractKilograms(capacity, balance))} ტ</strong></Stat>
      </Stats>
      <Hint>ტევადობები პირობითია და არ წარმოადგენს ფიზიკური უსაფრთხოების ზღვარს.</Hint>
      <Layout>
        <Panel>
          <PanelTitle>რეზერვუარები</PanelTitle>
          <Label htmlFor='tank-search'>რეზერვუარის ძებნა</Label>
          <Input id='tank-search' value={search} onChange={(event) => setSearch(event.target.value)} placeholder='რეზერვუარის ნომერი' />
          <List aria-label='რეზერვუარების სია'>
            {visible.map((tank) => <FilterButton key={tank.id} type='button' $active={tank.id === selected?.id} onClick={() => setSelectedId(tank.id)}>№ {tank.number}</FilterButton>)}
          </List>
        </Panel>
        <ScenePanel>
          <SceneHeader><h2>რეზერვუარების პარკი</h2><span>3D განლაგება სქემატურია</span></SceneHeader>
          {loading ? <Empty>იტვირთება...</Empty> : visible.length === 0
            ? <Empty>{data.reservoirs.length ? 'რეზერვუარი ვერ მოიძებნა' : 'რეზერვუარები ჯერ არ დამატებულა'}</Empty>
            : <TankScene tanks={selected ? [selected] : []} selectedId={selected?.id} onSelect={(tank) => setSelectedId(tank.id)} />}
          <Legend><span><i style={{ background: '#22b998' }} />&lt;80%</span><span><i style={{ background: '#e5ad55' }} />80–&lt;95%</span><span><i style={{ background: '#ef626d' }} />95–100%</span></Legend>
        </ScenePanel>
        <RightColumn>
          <Panel>
            <PanelTitle>რეზერვუარის დეტალები</PanelTitle>
            {selected ? <>
              <TankName>№ {selected.number}</TankName>
              <Detail><span>ტევადობა</span><strong>{formatTonnes(selected.capacity)} ტ</strong></Detail>
              <Detail><span>ნაშთი</span><strong>{formatTonnes(selected.balance)} ტ</strong></Detail>
              <Detail><span>თავისუფალი</span><strong>{formatTonnes(subtractKilograms(selected.capacity, selected.balance))} ტ</strong></Detail>
              <Detail><span>შევსება</span><strong style={{ color: statusColor(percent(selected)) }}>{format(percent(selected), 0)}%</strong></Detail>
              {isAuthenticated && <Actions><Button type='button' onClick={openMovement}>გამოკლება</Button><Button type='button' onClick={() => openTank(selected)}>რედაქტირება</Button></Actions>}
            </> : <Hint>აირჩიეთ რეზერვუარი დეტალების სანახავად.</Hint>}
          </Panel>
        </RightColumn>
      </Layout>
      </>}
      {modal && <Modal labelledBy='reservoir-dialog-title' onClose={() => { if (!busy) closeModal() }}>
        <DialogHeading><h2 id='reservoir-dialog-title'>{modal === 'import' ? 'დეკლარაციების ატვირთვა' : modal === 'movement' ? 'ნაშთის გამოკლება' : modal === 'edit' ? 'რეზერვუარის რედაქტირება' : 'რეზერვუარის დამატება'}</h2><button type='button' aria-label='დახურვა' onClick={closeModal} disabled={busy}>×</button></DialogHeading>
        <form onSubmit={submit}>
          {modal === 'import' ? <>
            <Label htmlFor='declaration-files'>დეკლარაციის PDF ფაილები</Label>
            <Input id='declaration-files' type='file' accept='application/pdf,.pdf' multiple onChange={importFiles} disabled={busy} />
            <Hint>PDF-ები მუშავდება თქვენს მოწყობილობაზე. შეამოწმეთ მონაცემები შენახვამდე; შეცდომის შემთხვევაში არცერთი დეკლარაცია არ შეინახება.</Hint>
            {fileErrors.map((message, index) => <ErrorMessage role='alert' key={index}>{message}</ErrorMessage>)}
            {declarations.map((entry, index) => <React.Fragment key={`${entry.fileName}-${index}`}>
              <Detail><span>{entry.fileName} · {entry.tankNumber ? `№ ${entry.tankNumber} · ` : ''}C{entry.declarationNumber}/{entry.registrationDate.slice(0, 4)}</span><strong>{entry.quantityTonnes ? `${format(entry.quantityTonnes, 6)} ტ` : '—'}</strong></Detail>
              {entry.requiresManualTank && <>
                <Label htmlFor={`declaration-tank-${index}`}>{entry.fileName} — რეზერვუარის ნომერი</Label>
                <Input id={`declaration-tank-${index}`} type='text' maxLength={100} pattern='.*\S.*' required value={entry.tankNumber} onChange={(event) => {
                  setDeclarations((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, tankNumber: event.target.value } : item))
                  setCapacitiesConfirmed(false)
                }} />
                <Hint>PDF-ში რეზერვუარის ერთი ნომერი ვერ განისაზღვრა. შეიყვანეთ ნომერი ხელით.</Hint>
              </>}
              <DeclarationFields>
                <div>
                  <Label htmlFor={`declaration-${index}-number`}>C ნომერი</Label>
                  <Input id={`declaration-${index}-number`} type='text' inputMode='numeric' pattern='[0-9]+' maxLength={100} required value={entry.declarationNumber} onChange={(event) => {
                    const value = event.target.value
                    setDeclarations((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, declarationNumber: value } : item))
                  }} />
                </div>
                <div>
                  <Label htmlFor={`declaration-${index}-quantity`}>წონა, ტონა</Label>
                  <Input id={`declaration-${index}-quantity`} type='number' min='0.000001' step='0.000001' required value={entry.quantityTonnes} onChange={(event) => {
                    const value = event.target.value
                    setDeclarations((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, quantityTonnes: value } : item))
                  }} />
                </div>
                {declarationDetails.map(([key, label, type]) => <div key={key}>
                  <Label htmlFor={`declaration-${index}-${key}`}>{label}</Label>
                  <Input id={`declaration-${index}-${key}`} type={type || 'text'} required
                    maxLength={type ? undefined : 500} min={type === 'number' ? '0' : undefined}
                    max={type === 'number' ? '999999999' : undefined} step={type === 'number' ? '1' : undefined}
                    pattern={type ? undefined : '.*\\S.*'}
                    value={entry[key] || ''} onChange={(event) => {
                      const value = event.target.value
                      setDeclarations((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item))
                    }} />
                </div>)}
              </DeclarationFields>
            </React.Fragment>)}
            {newTankNumbers.length > 0 && <Hint>ნახაზზე მოცულობა მ³-შია; ქვემოთ მოცემული რიცხვები თქვენი მითითებით პირობითად ტონებად გამოიყენება. შეამოწმეთ ტევადობები.</Hint>}
            {newTankNumbers.map((number, index) => <React.Fragment key={number}>
              <Label htmlFor={`capacity-input-${index}`}>რეზერვუარი № {number} — ტევადობა, ტონა</Label>
              <Input id={`capacity-input-${index}`} type='number' min='0.000001' step='0.000001' required value={Object.hasOwn(capacities, number) ? capacities[number] : ''} onChange={(event) => { setCapacities({ ...capacities, [number]: event.target.value }); setCapacitiesConfirmed(false) }} />
            </React.Fragment>)}
            {newTankNumbers.length > 0 && <Label><input type='checkbox' required checked={capacitiesConfirmed} onChange={(event) => setCapacitiesConfirmed(event.target.checked)} /> დავადასტურე ახალი რეზერვუარების ტევადობები</Label>}
          </> : modal === 'movement' ? <>
            <Hint>რეზერვუარი № {selected?.number}</Hint>
            <Label htmlFor='movement-quantity'>რაოდენობა, ტონა</Label><Input id='movement-quantity' type='number' min='0.000001' step='0.000001' required value={movementForm.quantity} onChange={(event) => setMovementForm({ ...movementForm, quantity: event.target.value })} />
          </> : <>
            <Label htmlFor='tank-number'>რეზერვუარის ნომერი</Label><Input id='tank-number' required value={tankForm.number} onChange={(event) => setTankForm({ ...tankForm, number: event.target.value })} />
            <Label htmlFor='tank-capacity'>ტევადობა, ტონა</Label><Input id='tank-capacity' type='number' min='0.000001' step='0.000001' required value={tankForm.capacity} onChange={(event) => setTankForm({ ...tankForm, capacity: event.target.value })} />
          </>}
          {modalError && <ErrorMessage role='alert'>{modalError}</ErrorMessage>}
          <Actions><Button type='submit' disabled={busy || (modal === 'import' && (!declarations.length || fileErrors.length > 0))}>{busy ? 'მუშავდება...' : 'შენახვა'}</Button><Button type='button' onClick={closeModal} disabled={busy}>გაუქმება</Button></Actions>
        </form>
      </Modal>}
      {limitError && <Modal alert labelledBy='limit-title' onClose={() => setLimitError('')}><DialogHeading><h2 id='limit-title'>რაოდენობის შეზღუდვა</h2></DialogHeading><ErrorMessage>{limitError}</ErrorMessage><Button type='button' onClick={() => setLimitError('')}>გასაგებია</Button></Modal>}
      </div>
      <div role='tabpanel' id='tank-panel-declarations' aria-labelledby='tank-tab-declarations' hidden={activeTab !== 'declarations'}>
        {activeTab === 'declarations' && (isAuthenticated ? <ReservoirDeclarations onDeleted={load} /> : <Hint>დეკლარაციების სანახავად საჭიროა ადმინისტრატორის ავტორიზაცია.</Hint>)}
      </div>
    </Page>
  )
}

const Page = styled.div`padding: 2rem; color: #233446; background: #edf2f6; min-height: 80vh;`
const TabList = styled.div`display:flex; flex-wrap:wrap; gap:.6rem; margin-bottom:2rem;`
const Tab = styled.button`padding:1rem 1.4rem; border-radius:.8rem; background:${({ $active }) => $active ? '#16866e' : '#fff'}; color:${({ $active }) => $active ? '#fff' : '#526774'}; font-size:1.3rem; font-weight:600; cursor:pointer; &:focus-visible{outline:2px solid #16866e; outline-offset:2px;}`
const Heading = styled.div`display:flex; justify-content:space-between; align-items:center; gap:1.5rem; margin-bottom:2rem; flex-wrap:wrap; h1{font-size:2.4rem;} p{font-size:1.3rem; color:#718493; margin-top:.5rem;}`
const Button = styled.button`padding:1rem 1.4rem; border-radius:.8rem; background:#e2f5ef; color:#16866e; font-size:1.3rem; font-weight:600; cursor:pointer; &:hover{background:#c9ebe1;} &:disabled{opacity:.5; cursor:wait;} &:focus-visible{outline:2px solid #16866e;}`
const Stats = styled.div`display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:1.2rem; margin-bottom:1.5rem; @media(max-width:850px){grid-template-columns:repeat(2,minmax(0,1fr));} @media(max-width:450px){grid-template-columns:1fr;}`
const Stat = styled.div`background:#fff; border-radius:1rem; padding:1.5rem; display:flex; flex-direction:column; gap:.7rem; span{font-size:1.2rem;color:#81919c;} strong{font-size:1.8rem;}`
const Layout = styled.div`display:grid; grid-template-columns:22rem minmax(0,1fr) 28rem; gap:1.5rem; align-items:start; @media(max-width:1200px){grid-template-columns:20rem minmax(0,1fr); } @media(max-width:700px){grid-template-columns:1fr;}`
const Panel = styled.section`background:#fff; border-radius:1rem; padding:1.5rem; min-width:0;`
const PanelTitle = styled.h2`font-size:1.5rem; margin-bottom:1.4rem;`
const RightColumn = styled.div`display:grid; gap:1.5rem; @media(max-width:1200px){grid-column:1 / -1; grid-template-columns:repeat(3,minmax(0,1fr));} @media(max-width:700px){grid-template-columns:1fr;}`
const ScenePanel = styled.section`position:relative; height:65rem; min-height:45rem; overflow:hidden; background:#edf2f6; border-radius:1rem; canvas{touch-action:none;} @media(max-width:700px){height:48rem;}`
const SceneHeader = styled.div`position:absolute; z-index:1; left:1.5rem; top:1.5rem; pointer-events:none; h2{font-size:1.5rem;} span{font-size:1.1rem; color:#81919c;}`
const Empty = styled.div`height:100%; display:grid; place-items:center; color:#81919c; font-size:1.4rem;`
const TankLabel = styled.button`background:#fff; border:1px solid #d5e4e6; border-radius:.5rem; padding:.4rem .8rem; white-space:nowrap; color:#233446; font-size:1.2rem; cursor:pointer; small{display:block; color:#16866e; font-size:1rem;}`
const Legend = styled.div`position:absolute; bottom:1rem; left:1rem; display:flex; flex-wrap:wrap; gap:1rem; background:#ffffffd9; padding:.8rem; border-radius:.8rem; span{font-size:1.1rem; display:flex; align-items:center; gap:.4rem;} i{width:.8rem; height:.8rem; border-radius:50%;}`
const FilterButton = styled.button`display:block; text-align:left; width:100%; padding:.8rem; border-radius:.6rem; color:${({ $active }) => $active ? '#16866e' : '#607484'}; background:${({ $active }) => $active ? '#e5f6f0' : 'transparent'}; font-size:1.2rem; cursor:pointer; overflow-wrap:anywhere; &:focus-visible{outline:2px solid #16866e;}`
const List = styled.div`max-height:24rem; overflow:auto; margin-top:1rem;`
const Label = styled.label`display:block; margin:1.2rem 0 .5rem; font-size:1.2rem; font-weight:600;`
const Input = styled.input`width:100%; padding:1rem; border:1px solid #dce5e9; border-radius:.7rem; font-size:1.3rem; color:#233446; &:focus-visible{outline:2px solid #16866e;}`
const DeclarationFields = styled.div`display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 1rem; @media(max-width:500px){grid-template-columns:1fr;}`
const Hint = styled.p`font-size:1.2rem; color:#81919c; line-height:1.6; margin:.8rem 0;`
const Detail = styled.div`display:flex; justify-content:space-between; gap:1rem; padding:.7rem 0; border-bottom:1px solid #edf2f5; span,strong{font-size:1.2rem;} span{color:#81919c;} strong{text-align:right;}`
const TankName = styled.h3`font-size:2rem; margin-bottom:1rem;`
const Actions = styled.div`display:flex; gap:.8rem; flex-wrap:wrap; margin-top:1.5rem;`
const ErrorMessage = styled.div`padding:1rem; background:#fee2e2; color:#922e35; border-radius:.7rem; font-size:1.2rem; margin:1rem 0; button{background:none;color:inherit;text-decoration:underline;cursor:pointer;font-size:inherit;}`
const Dialog = styled.dialog`width:min(calc(100% - 3rem),48rem); max-height:90vh; margin:auto; overflow:auto; background:white; color:#233446; border-radius:1.2rem; padding:2rem; &::backdrop{background:#10233188;}`
const DialogHeading = styled.div`display:flex; justify-content:space-between; gap:1rem; align-items:center; h2{font-size:1.8rem;} button{font-size:2.4rem;background:none;cursor:pointer;color:#526774;}`
