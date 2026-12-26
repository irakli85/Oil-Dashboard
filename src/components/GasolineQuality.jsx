import React, { useEffect, useMemo, useRef, useState } from 'react'
import styled, { createGlobalStyle } from 'styled-components'
import { dieselStandards, evaluateMeasurement, gasolineStandards, unitsByType } from '../services/gasolineQuality'
import { readGasolinePdf } from '../services/gasolinePdf'
import CategoryHeader from './CategoryHeader'
import qualityIcon from '../assets/quality.svg'

const PrintStyles = createGlobalStyle`
  @media print {
    body * { visibility: hidden !important; }
    .quality-print, .quality-print * { visibility: visible !important; }
    .quality-print { position: absolute !important; inset: 0 auto auto 0; width: 100% !important; padding: 0 !important; box-shadow: none !important; }
    .quality-print .screen-only { display: none !important; }
    .quality-print .print-only { display: block !important; }
    .quality-print table { font-size: 9pt !important; }
    .quality-print .table-scroll { overflow: visible !important; }
    .quality-print table { min-width: 0 !important; }
    .quality-print tr { break-inside: avoid; }
    @page { margin: 12mm; }
  }
`

const Page = styled.section`
  padding: 2rem;
  color: #233447;
  font-size: 1.4rem;
  & * { font-size: inherit; }
  h1 { font-size: 2.8rem; margin: 0 0 .8rem; }
  .category-heading h1 { font-size: 2.7rem; margin: 0; }
  .category-heading p { font-size: 1.45rem; line-height: 1.6; }
  h2 { font-size: 1.8rem; margin: 0 0 1rem; }
  p { line-height: 1.55; }
  button, input, select { font: inherit; }
  button { cursor: pointer; border: 0; border-radius: .8rem; padding: 1.1rem 1.6rem; color: white; background: #168565; font-weight: 600; }
  button:disabled { opacity: .5; cursor: not-allowed; }
  input, select { border: 1px solid #cbd5e1; border-radius: .6rem; padding: .8rem; background: white; color: #233447; max-width: 100%; }
  button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible { outline: 3px solid #17684f; outline-offset: 2px; }
  .card { background: #fff; border: 1px solid #e1e8ed; border-radius: 1.4rem; margin-top: 1.6rem; padding: 2rem; box-shadow: 0 8px 26px #3545570a; }
  @media screen { .quality-print { margin-top: 3.2rem; } .quality-print .table-scroll { margin-top: 1.6rem; } }
  .upload { display: flex; flex-wrap: wrap; align-items: end; gap: 1.4rem; }
  .upload-intro { margin-bottom: 1.6rem; }
  .upload label { display: flex; flex-direction: column; gap: .6rem; font-weight: 600; }
  .upload .fuel-type { margin-right: 1.2rem; }
  .upload select { min-height: 4.4rem; }
  .upload ~ [role='status'] { margin-top: 1.6rem; }
  .processing-status { color: #b45309; font-weight: 600; }
  .processing-dots { display: inline-flex; gap: .1em; margin-left: .1em; }
  .processing-dots span { display: inline-block; animation: processing-dot 1.2s ease-in-out infinite; }
  .processing-dots span:nth-child(2) { animation-delay: .2s; }
  .processing-dots span:nth-child(3) { animation-delay: .4s; }
  @keyframes processing-dot {
    0%, 60%, 100% { opacity: .3; transform: translateY(0); }
    30% { opacity: 1; transform: translateY(-.15em); }
  }
  @media (prefers-reduced-motion: reduce) {
    .processing-dots span { animation: none; opacity: 1; transform: none; }
  }
  .file-picker { display: flex; align-items: center; gap: 1rem; min-width: 0; max-width: 100%; }
  .file-picker input { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
  .file-picker-button { display: inline-flex; align-items: center; gap: .7rem; min-height: 4.4rem; padding: 0 1.3rem; border: 1px solid #b8dccc; border-radius: .8rem; color: #24634f; background: #e7f5ef; cursor: pointer; white-space: nowrap; }
  .file-picker-button svg { width: 1.8rem; height: 1.8rem; flex-shrink: 0; }
  .file-picker input:focus-visible + .file-picker-button { outline: 3px solid #17684f; outline-offset: 2px; }
  .file-picker input:disabled + .file-picker-button { opacity: .5; cursor: not-allowed; }
  .file-picker input:not(:disabled) + .file-picker-button:hover { background: #d7eee3; }
  .file-name { max-width: 18rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #64748b; font-weight: 400; }
  .message { color: #a53a35; font-weight: 600; }
  .extraction-message { margin-top: 1.6rem; }
  .extraction-message .status-badge { max-width: 100%; text-align: left; white-space: normal; }
  .hint { color: #64748b; }
  .actions { display: flex; flex-wrap: wrap; gap: 1rem; margin-top: 1.6rem; align-items: center; }
  .print-action { display: inline-flex; align-items: center; gap: .8rem; }
  .print-action svg { width: 1.8rem; height: 1.8rem; }
  .review-actions { margin-top: 2rem; }
  .review-actions input[type='checkbox'] { accent-color: #168565; }
  .secondary { color: #24634f; background: #e7f5ef; }
  .table-scroll { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; min-width: 74rem; }
  th, td { padding: 1rem .7rem; border-bottom: 1px solid #e7edf1; text-align: left; vertical-align: middle; }
  th { color: #64748b; font-size: 1.2rem; }
  td:first-child { width: 32%; }
  .indicator-label { display: flex; align-items: center; gap: .8rem; }
  .indicator-number { display: grid; width: 2.6rem; height: 2.6rem; flex: 0 0 auto; place-items: center; border-radius: .7rem; background: #e8f4ef; color: #278568; font-size: 1.2rem; font-weight: 700; }
  td input { width: 9rem; }
  td select { width: 11rem; }
  .candidate { margin-top: .8rem; color: #854d0e; line-height: 1.4; }
  .candidate button { min-height: 4.4rem; margin: .6rem .5rem 0 0; padding: .8rem; }
  .result-pass input { border-color: #278568; background: #e8f4ef; color: #17684f; }
  .result-fail input { border-color: #dfe8e4; background: #fee2e2; color: #53645d; }
  .status-pass { color: #168565; }
  .status-badge { display: inline-flex; min-height: 4.4rem; align-items: center; justify-content: center; padding: 0 1.4rem; border: 1px solid; border-radius: .8rem; font-size: 1.2rem; font-weight: 600; }
  .status-pass .status-badge { border-color: #278568; background: #e8f4ef; color: #17684f; }
  .status-fail { color: #b02c37; }
  .status-fail .status-badge { border-color: #dfe8e4; background: #fee2e2; color: #53645d; }
  .status-unknown { color: #6b7280; }
  .status { font-weight: 700; }
  .info-trigger { display: inline-grid; place-items: center; width: 4.4rem; height: 4.4rem; padding: 0; border-radius: 50%; color: #168565; background: transparent; vertical-align: middle; }
  .info-trigger svg { width: 2rem; height: 2rem; }
  .info-trigger:hover, .info-trigger[aria-expanded='true'] { background: #e7f5ef; }
  .vapor-info { margin-top: 1.2rem; padding: 1.2rem; border-left: 3px solid #168565; background: #f3faf7; }
  .history { display: flex; flex-wrap: wrap; gap: .8rem; }
  .history button { color: #405365; background: #f1f5f9; font-weight: 500; }
  .missing-dialog { width: min(calc(100% - 3rem), 48rem); max-height: 85vh; margin: auto; overflow: auto; background: white; color: #233447; border: 0; border-radius: 1.2rem; padding: 2rem; box-shadow: 0 16px 48px #10233130; }
  .missing-dialog::backdrop { background: #10233188; }
  .missing-dialog p { margin: 0 0 1.2rem; }
  .missing-dialog ul { margin: 0 0 2rem; padding-left: 2rem; line-height: 1.6; }
  .print-only { display: none; }
  @media (max-width: 700px) { padding: 1rem; .card { padding: 1.4rem; } h1 { font-size: 2.3rem; } }
  @media (max-width: 560px) { .category-heading h1 { font-size: 2.3rem; } .category-heading p { font-size: 1.35rem; } }
`

const statusLabels = {
  pass: 'შეესაბამება', fail: 'არ შეესაბამება', unknown: '—',
}
const vaporExplanation = 'ნაჯერი ორთქლის წნევის შედეგი მთელი წლის განმავლობაში შედარებულია 80 kPa-ის ზღვართან. დადგენილება №124 ამ ზღვარს ადგენს მხოლოდ ზაფხულის პერიოდში — 1 მაისიდან 1 ოქტომბრამდე. სხვა პერიოდში ეს შედარება არ ნიშნავს, რომ აღნიშნული სეზონური მოთხოვნა მოქმედებს.'
const standardsFor = (type) => type === 'diesel' ? dieselStandards : gasolineStandards
const blankMeasurements = (type = 'gasoline') => Object.fromEntries(standardsFor(type).map((standard) => [standard.id, { value: '', unit: standard.unit }]))

async function request(options) {
  let response
  try {
    response = await fetch('/api/quality', options)
  } catch (error) {
    console.error('[quality api] request failed', error)
    throw new Error('სერვერთან დაკავშირება ვერ მოხერხდა')
  }
  if (!response.ok && !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(`სერვერთან დაკავშირება ვერ მოხერხდა (HTTP ${response.status})`)
  }
  let data
  try {
    data = await response.json()
  } catch (error) {
    console.error('[quality api] invalid response', error)
    throw new Error(`სერვერმა არასწორი პასუხი დააბრუნა (HTTP ${response.status})`)
  }
  if (!response.ok) throw new Error(data.error || `მონაცემების დამუშავება ვერ მოხერხდა (HTTP ${response.status})`)
  return data
}

function MissingMeasurementsDialog({ labels, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return <dialog ref={ref} className='missing-dialog' aria-labelledby='missing-measurements-title' aria-describedby='missing-measurements-description' onCancel={(event) => { event.preventDefault(); onClose() }} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); onClose() } }}>
    <h2 id='missing-measurements-title'>მონაცემების ხელით შევსება</h2>
    <p id='missing-measurements-description'>შემდეგი მაჩვენებლები შეავსეთ ხელით ან დაადასტურეთ შემოთავაზებული მნიშვნელობა:</p>
    <ul>{labels.map((label) => <li key={label}>{label}</li>)}</ul>
    <button type='button' onClick={onClose}>გასაგებია</button>
  </dialog>
}

export default function GasolineQuality() {
  const [file, setFile] = useState(null)
  const [fuelType, setFuelType] = useState('gasoline')
  const [product, setProduct] = useState('ბენზინი')
  const [measurements, setMeasurements] = useState(blankMeasurements)
  const [vaporInfoOpen, setVaporInfoOpen] = useState(false)
  const [reports, setReports] = useState([])
  const [historyError, setHistoryError] = useState('')
  const [reviewed, setReviewed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [message, setMessage] = useState('')
  const [messageVariant, setMessageVariant] = useState('')
  const [missingMeasurements, setMissingMeasurements] = useState([])
  const [suggestions, setSuggestions] = useState({})

  useEffect(() => {
    let active = true
    request().then((data) => { if (active) setReports(data.reports) })
      .catch((error) => { if (active) setHistoryError(error.message) })
    return () => { active = false }
  }, [])

  const standards = standardsFor(fuelType)
  const results = useMemo(() => Object.fromEntries(standards.map((standard) => [
    standard.id, evaluateMeasurement(standard, measurements[standard.id]),
  ])), [measurements, standards])

  function changeFuelType(type) {
    setFuelType(type)
    setProduct(type === 'diesel' ? 'დიზელი' : 'ბენზინი')
    setMeasurements(blankMeasurements(type))
    setSuggestions({})
    setReviewed(false)
    setMessage('')
    setMessageVariant('')
  }

  function changeMeasurement(id, key, value) {
    setMeasurements((current) => ({ ...current, [id]: { ...current[id], [key]: value } }))
    if (key === 'value') removeSuggestion(id)
    setReviewed(false)
  }

  function removeSuggestion(id) {
    setSuggestions((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
    setReviewed(false)
  }

  function confirmSuggestion(id) {
    const suggestion = suggestions[id]
    setMeasurements((current) => ({
      ...current,
      [id]: {
        value: suggestion.value,
        unit: suggestion.unit || current[id].unit,
        ...(suggestion.marked ? { marked: true } : {}),
      },
    }))
    removeSuggestion(id)
    setReviewed(false)
  }

  async function importPdf() {
    if (!file) {
      setMessageVariant('')
      return setMessage('აირჩიეთ სერტიფიკატის PDF')
    }
    setBusy(true)
    setReviewed(false)
    setMessage('')
    setMessageVariant('')
    try {
      const extracted = await readGasolinePdf(file, setProgress, standards)
      const next = blankMeasurements(fuelType)
      const nextSuggestions = {}
      let count = 0
      for (const [id, entry] of Object.entries(extracted)) {
        const standard = standards.find((item) => item.id === id)
        if (!standard) continue
        if (entry.reviewReason) nextSuggestions[id] = entry
        else if (unitsByType[standard.unit].includes(entry.unit)) { next[id] = entry; count += 1 }
      }
      setSuggestions(nextSuggestions)
      setMissingMeasurements(standards.filter((standard) => !next[standard.id].value).map((standard) => standard.label))
      if (!count && !Object.keys(nextSuggestions).length) {
        setMessage('მაჩვენებლების ამოცნობა ვერ მოხერხდა. შეავსეთ მონაცემები ხელით და გადაამოწმეთ სერტიფიკატთან.')
        return
      }
      setMeasurements(next)
      setProduct(fuelType === 'diesel' ? 'დიზელი' : 'ბენზინი')
      setReviewed(false)
      const complete = count === standards.length
      setMessageVariant(complete ? 'pass' : 'fail')
      setMessage(complete
        ? `ამოიცნო ყველა საჭირო (${count}) მაჩვენებელი. აუცილებლად გადაამოწმეთ სერტიფიკატთან თანხვედრა`
        : `ამოიცნო ${count} მაჩვენებელი. აუცილებლად გადაამოწმეთ სერტიფიკატთან.`)
    } catch (error) {
      console.error('[quality pdf]', error)
      setMessage(`PDF-ის დამუშავება ვერ მოხერხდა: ${error.message}`)
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  async function save() {
    setBusy(true)
    setMessage('')
    setMessageVariant('')
    try {
      const data = await request({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product, measurements, fuelType }) })
      setReports((current) => [data.report, ...current].slice(0, 200))
      setHistoryError('')
      const markerLost = Object.entries(measurements).some(([id, entry]) => entry.marked && !data.report.measurements[id]?.marked)
      const informationalLost = measurements.cetane?.informational && !data.report.measurements.cetane?.informational
      setMessage(markerLost || informationalLost
        ? 'შედეგი შენახულია, მაგრამ სერტიფიკატის შენიშვნის ნიშანი ვერ შეინახა. განაახლეთ API სერვერი და ხელახლა შეინახეთ.'
        : 'შედეგი შენახულია. PDF არ ინახება.')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  function openReport(report) {
    setFuelType(report.fuel_type || 'gasoline')
    setProduct(report.product)
    setMeasurements(report.measurements)
    setSuggestions({})
    setReviewed(false)
    setMessage('')
    setMessageVariant('')
  }

  return <Page>
    <PrintStyles />
    {missingMeasurements.length > 0 && <MissingMeasurementsDialog labels={missingMeasurements} onClose={() => setMissingMeasurements([])} />}
    <div className='screen-only'>
      <div className='category-heading'><CategoryHeader title='ხარისხის შესაბამისობა' description='ბენზინისა და დიზელის ხარისხის სერტიფიკატის მაჩვენებლების შედარება საქართველოს მთავრობის დადგენილებების მოთხოვნებთან' icon={qualityIcon} /></div>
      <div className='card'>
        <h2>სერტიფიკატის შემოწმება</h2>
        <p className='hint upload-intro'>აირჩიეთ საწვავის ტიპი და ატვირთეთ ხარისხის სერთიფიკატი PDF ფორმატში</p>
        <div className='upload'>
          <label className='fuel-type'>საწვავის ტიპი<select value={fuelType} disabled={busy} onChange={(event) => changeFuelType(event.target.value)}><option value='gasoline'>ბენზინი</option><option value='diesel'>დიზელი</option></select></label>
          <label>ხარისხის სერტიფიკატი (PDF)<span className='file-picker'><input type='file' aria-label='ხარისხის სერტიფიკატი (PDF)' aria-describedby='quality-file-name' disabled={busy} accept='.pdf,application/pdf' onChange={(event) => { setFile(event.target.files?.[0] || null); setSuggestions({}); setReviewed(false) }} /><span className='file-picker-button' aria-hidden='true'><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'><path d='M12 16V4m-4 4 4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3'/></svg>აირჩიე ფაილი</span><span id='quality-file-name' className='file-name' title={file?.name}>{file?.name || 'ფაილი არ არის არჩეული'}</span></span></label>
          <button type='button' disabled={busy} onClick={importPdf}>მონაცემების ამოცნობა</button>
        </div>
        {busy && <p role='status' className='processing-status'>მუშავდება<span className='processing-dots' aria-hidden='true'><span>.</span><span>.</span><span>.</span></span>{progress && ` ${progress}`}</p>}
        {message && <p role='status' className={messageVariant ? `extraction-message status-${messageVariant}` : 'message'}>{messageVariant ? <span className='status-badge'>{message}</span> : message}</p>}
      </div>
    </div>
    <div className='card quality-print'>
      <div className='print-only'><h1>ხარისხის მაჩვენებლების შედარება</h1><p>პროდუქტი: {product}</p></div>
      <div className='screen-only'>
        <h2>{fuelType === 'diesel' ? 'დიზელის' : 'ბენზინის'} მაჩვენებლები</h2>
        <label>პროდუქტი <input value={product} maxLength={100} onChange={(event) => { setProduct(event.target.value); setReviewed(false) }} /></label>
        <p className='hint'>ბუნდოვანი ან ამოუცნობი მონაცემები შეავსეთ ხელით.</p>
      </div>
      <div className='table-scroll'>
        <table>
          <thead><tr><th>ხარისხობრივი მაჩვენებელი</th><th>სტანდარტი</th><th>შედეგი</th><th>ერთეული</th><th>შესაბამისობა</th></tr></thead>
          <tbody>{standards.map((standard, index) => {
            const entry = measurements[standard.id]
            const result = results[standard.id]
            const suggestion = suggestions[standard.id]
            return <tr key={standard.id}>
              <td>
                <div className='indicator-label'>
                  <span className='indicator-number'>{index + 1}</span>
                  <span>{standard.label}</span>
                  {standard.id === 'vapor' && <button type='button' className='screen-only info-trigger' aria-label='ნაჯერი ორთქლის წნევის შესახებ ინფორმაცია' aria-expanded={vaporInfoOpen} aria-controls='vapor-info' onClick={() => setVaporInfoOpen((open) => !open)}><svg viewBox='0 0 24 24' fill='none' aria-hidden='true'><circle cx='12' cy='12' r='9' stroke='currentColor' strokeWidth='1.8'/><path d='M12 10.5v5M12 7.5h.01' stroke='currentColor' strokeWidth='2' strokeLinecap='round'/></svg></button>}
                </div>
                {standard.id === 'cetane' && entry.informational && <span className='print-only'>მხოლოდ საინფორმაციო შედეგია</span>}
                {standard.id === 'vapor' && <p id='vapor-info' className='screen-only hint vapor-info' hidden={!vaporInfoOpen}>{vaporExplanation}</p>}
              </td>
              <td>{standard.direction === 'max' ? '≤' : standard.exclusive ? '>' : '≥'} {standard.limit} {standard.unit}</td>
              <td className={`result-${result.status}`}>
                <span className='print-only'>{entry.value || '—'}{entry.marked ? '*' : ''}</span>
                <input className='screen-only' aria-label={`${standard.label} შედეგი`} value={entry.value} onChange={(event) => changeMeasurement(standard.id, 'value', event.target.value)} placeholder='—' />
                {entry.marked && <span className='screen-only' aria-label='სერტიფიკატში შენიშვნით მონიშნული შედეგი'> *</span>}
                {suggestion && <div className='candidate screen-only'>
                  <div>სავარაუდო: {suggestion.value}{suggestion.unit ? ` ${suggestion.unit}` : ''}</div>
                  <div>{suggestion.reviewReason === 'oxygenates-label' ? 'სერტიფიკატში: Oxygenates content. გადაამოწმეთ მაჩვენებელი.' : 'ერთეული ვერ ამოიკითხა. გადაამოწმეთ არჩეული ერთეული.'}</div>
                  <button type='button' onClick={() => confirmSuggestion(standard.id)} aria-label={`${standard.label}: დადასტურება (${suggestion.unit || entry.unit})`}>დადასტურება ({suggestion.unit || entry.unit})</button>
                  <button type='button' className='secondary' onClick={() => removeSuggestion(standard.id)} aria-label={`${standard.label}: კანდიდატის უარყოფა`}>უარყოფა</button>
                </div>}
              </td>
              <td><span className='print-only'>{entry.unit}</span><select className='screen-only' aria-label={`${standard.label} ერთეული`} value={entry.unit} onChange={(event) => changeMeasurement(standard.id, 'unit', event.target.value)}>{unitsByType[standard.unit].map((unit) => <option key={unit}>{unit}</option>)}</select>{entry.unit !== standard.unit && result.value !== undefined && <div className='hint'>≈ {entry.value.match(/^\s*(<=|>=|<|>|≤|≥)/)?.[1]}{Number(result.value.toPrecision(8))} {standard.unit}</div>}</td>
              <td className={`status status-${result.status}`} aria-label={result.status === 'unknown' ? 'შეფასებისთვის არასაკმარისი მონაცემები' : undefined}>{result.status === 'unknown' ? statusLabels.unknown : <span className='status-badge'>{statusLabels[result.status]}</span>}</td>
            </tr>
          })}</tbody>
        </table>
      </div>
      {fuelType === 'gasoline' && <p className='hint vapor-info print-only'>{vaporExplanation}</p>}
      {Object.values(measurements).some((entry) => entry.marked) && <p className='hint'>* სერტიფიკატში შედეგს ახლავს შენიშვნა. გადაამოწმეთ ლაბორატორიის განმარტება; შედარება ეფუძნება მითითებულ რიცხვით ზღვარს.</p>}
      <div className='screen-only review-actions'>
        {Object.keys(suggestions).length > 0 && <p className='message'>შენახვამდე ან ბეჭდვამდე დაადასტურეთ ან უარყავით შემოთავაზებული მნიშვნელობები.</p>}
        <label><input type='checkbox' checked={reviewed} onChange={(event) => setReviewed(event.target.checked)} /> გადავამოწმე მონაცემები სერტიფიკატთან</label>
        <div className='actions'>
          <button type='button' onClick={save} disabled={!reviewed || busy || !product.trim() || Object.keys(suggestions).length > 0}>შედეგის შენახვა</button>
          <button type='button' className='secondary print-action' onClick={() => window.print()} disabled={!reviewed || !product.trim() || Object.keys(suggestions).length > 0}><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'><path d='M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2'/><path d='M6 14h12v7H6zM18 12h.01'/></svg>ბეჭდვა</button>
        </div>
      </div>
    </div>
    <div className='card screen-only'>
      <h2>შენახული შედეგები</h2>
      {historyError ? <p className='message' role='alert'>{historyError}</p> : reports.length ? <div className='history'>{reports.map((report) => <button key={`${report.fuel_type || 'gasoline'}-${report.id}`} type='button' disabled={busy} onClick={() => openReport(report)}>{report.product} · {new Date(report.created_at).toLocaleString('ka-GE')}</button>)}</div> : <p className='hint'>შენახული შედეგები არ არის.</p>}
    </div>
  </Page>
}
