import React, { useEffect, useRef, useState } from 'react'
import { Container } from './Measurment'
import customs from '../assets/Customs.svg'
import styled from 'styled-components'
import pdf from '../assets/pdf.svg'
import { motion } from 'framer-motion';
import { documents, maxDocumentSize } from '../data/documents'
import { useAdminAuth } from './AdminAuthProvider'
import { getAdminAuthHeaders } from '../services/adminAuth'

const containerVariants = {
  hidden: {
    opacity: 0,
    x: '-100vw'
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      type: 'spring',
      mass: 0.4,
      damping: 8,
      when: 'beforeChildren',
      staggerChildren: 0.8
    }
  }
}

const childrenVariants = {
  hidden: {
    opacity: 0,
    x:'-100vw'
  },
  visible: {
    opacity: 1,
    x: 0
  }
}



function formatDate(value) {
  const date = value.length === 10 ? new Date(`${value}T12:00:00Z`) : new Date(value)
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tbilisi', day: '2-digit', month: '2-digit', year: 'numeric' }).format(date).replaceAll('/', '.')
}

async function request(body) {
  const response = await fetch('/api/documents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'დოკუმენტის განახლება ვერ მოხერხდა')
  return data
}

const Docs = () => {
  const { isAuthenticated } = useAdminAuth()
  const [updates, setUpdates] = useState(null)
  const [selected, setSelected] = useState(null)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const dialog = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/documents', { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'დოკუმენტების ჩატვირთვა ვერ მოხერხდა')
        setUpdates(Object.fromEntries(data.documents.map((item) => [item.id, item.updatedAt])))
      })
      .catch((cause) => { if (cause.name !== 'AbortError') setError(cause.message) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (selected) dialog.current?.showModal()
  }, [selected])

  function closeDialog() {
    if (busy) return
    dialog.current?.close()
    setSelected(null)
    setFile(null)
  }

  async function updateDocument(event) {
    event.preventDefault()
    if (!file || !file.name.toLowerCase().endsWith('.pdf') || file.size === 0 || file.size > maxDocumentSize) {
      setError('აირჩიეთ PDF ფაილი, რომლის ზომა არ აღემატება 50 MB-ს.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const upload = await request({ action: 'begin', id: selected.id })
      const form = new FormData()
      Object.entries(upload.fields).forEach(([key, value]) => form.append(key, value))
      form.append('file', new File([file], file.name, { type: 'application/pdf' }))
      const response = await fetch(upload.url, { method: 'POST', body: form })
      if (!response.ok) throw new Error('ფაილის ატვირთვა ვერ მოხერხდა')
      const result = await request({ action: 'complete', id: selected.id, uploadId: upload.uploadId })
      setUpdates((current) => ({ ...current, [selected.id]: result.document.updatedAt }))
      setMessage(result.warning || 'დოკუმენტი წარმატებით განახლდა.')
      dialog.current?.close()
      setSelected(null)
      setFile(null)
    } catch (cause) {
      setError(cause.message || 'დოკუმენტის განახლება ვერ მოხერხდა')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Container>
      <DivHead>
        <Img src={customs} alt="customs" />
        <P>კანონმდებლობა და სხვა სასარგებლო რესურსები</P>
      </DivHead>
      {message && <Notice role="status">{message}</Notice>}
      {error && !selected && <Notice role="alert">{error}</Notice>}
      <DivBody 
        variants={containerVariants}
        initial='hidden'
        animate='visible'
      >
        {documents.map((document) => <DivItem variants={childrenVariants} key={document.id}>
          <DivItem1>
            <img src={pdf} alt="pdf" />
            <Pitem>{document.title}
              {updates?.[document.id] && <Span>*განახლებულია - {formatDate(updates[document.id])}</Span>}
            </Pitem>
          </DivItem1>
          <Actions>
            {updates && <ItemBtn href={`/docs/${document.id}.pdf`} target="_blank" rel="noopener noreferrer">გადმოწერა</ItemBtn>}
            {isAuthenticated && <UpdateButton type="button" onClick={() => { setError(''); setSelected(document) }}>განახლება</UpdateButton>}
          </Actions>
        </DivItem>)}
      </DivBody>
      {selected && <Dialog ref={dialog} onCancel={(event) => { event.preventDefault(); closeDialog() }} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); closeDialog() } }} aria-labelledby="document-update-title" aria-describedby="document-update-description">
        <form onSubmit={updateDocument}>
          <div className="dialog-header">
            <div>
              <h2 id="document-update-title">დოკუმენტის განახლება</h2>
              <p id="document-update-description">აირჩიეთ ახალი ფაილი არსებული დოკუმენტის ჩასანაცვლებლად.</p>
            </div>
            <button className="close-button" type="button" onClick={closeDialog} disabled={busy} aria-label="ფანჯრის დახურვა">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="document-card">
            <img src={pdf} alt="" />
            <div>
              <span>დოკუმენტი</span>
              <p>{selected.title}</p>
            </div>
          </div>
          <div className="file-field">
            <label htmlFor="document-file">ახალი ფაილი</label>
            <div className="file-picker">
              <span className="file-picker-button" aria-hidden="true">ფაილის არჩევა</span>
              <span className="file-name" aria-hidden="true">{file ? file.name : 'ფაილი არ არის არჩეული'}</span>
              <input id="document-file" type="file" accept=".pdf,application/pdf" disabled={busy} aria-describedby="document-file-hint" onChange={(event) => { setFile(event.target.files?.[0] || null); setError('') }} />
            </div>
            <p id="document-file-hint">PDF ფორმატი · მაქსიმუმ 50 MB</p>
          </div>
          {error && <Notice role="alert">{error}</Notice>}
          <DialogActions>
            <button type="button" onClick={closeDialog} disabled={busy}>გაუქმება</button>
            <button type="submit" disabled={busy || !file}>{busy ? 'იტვირთება...' : 'ჩანაცვლება'}</button>
          </DialogActions>
        </form>
      </Dialog>}
    </Container>
  )
}

const Img = styled.img`
    width: 100%;
    border-radius: 1.5rem;
`

const DivHead = styled.div`
  position: relative;

  @media (max-width: 640px) {
    width: min(calc(100% + 3.2rem + 50px), calc(100vw - 1.8rem));
    margin-left: 0;
  }
`

const DivBody = styled(motion.div)`
  margin-top: 5rem;
  display: flex;
  flex-direction: column;
  gap: 5rem;
  width: 100%;
  margin-bottom: 10rem;

  @media (max-width: 768px) {
    gap: 2.5rem;
  }
`

const P = styled.p`
  width: min(100%, 100rem);
  font-size: 2.7rem;
  color: #fff;
  font-weight: 900;
  position: absolute;
  text-align: center;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 0 1.5rem;

  @media (max-width: 640px) {
    padding: 0 0.8rem;
  }

  @media (max-width: 560px) {
    font-size: 2.3rem;
  }
`
const DivItem = styled(motion.div)`
  display: flex;
  gap: 2rem;
  align-items: center;
  justify-content: space-between;

  @media (max-width: 768px) {
    flex-direction: column;
    align-items: stretch;
  }
`
const DivItem1 = styled.div`
  display: flex;
  gap: 2rem;
  align-items: center;
  flex: 1;

  @media (max-width: 560px) {
    align-items: flex-start;
    flex-direction: column;

    img {
      display: none;
    }
  }
`
const Pitem = styled.p`
  font-size: 1.8rem;
  font-weight: 700;
  max-width: 90rem;
  line-height: 1.6;

  @media (max-width: 560px) {
    font-size: 1.6rem;
  }
`
const ItemBtn = styled.a`
  background: #fff;
  width: 20rem;
  min-height: 5rem;
  color: #507C5C;
  font-size: 1.6rem;
  font-weight: 700;
  cursor: pointer;
  border: solid 4px #507C5C;
  &:hover{
    background: #507C5C;
    color: #fff;
  }
  transition: all 0.5s ease-in-out;
  padding: 1rem;
  justify-self: end;
  text-decoration: none;
  text-align: center;
  display: inline-flex;
  align-items: center;
  justify-content: center;

  @media (max-width: 768px) {
    width: 100%;
  }
`

const Actions = styled.div`
  display: flex;
  gap: 1rem;
  @media (max-width: 768px) { flex-direction: column; }
`

const UpdateButton = styled.button`
  min-width: 14rem;
  min-height: 5rem;
  padding: 1rem;
  border: 0;
  background: #507C5C;
  color: #fff;
  font-size: 1.6rem;
  font-weight: 700;
  cursor: pointer;
  &:hover { background: #3d6247; }
`

const Notice = styled.p`
  margin-top: 1.5rem;
  font-size: 1.5rem;
  color: #a13823;
`

const Dialog = styled.dialog`
  width: min(58rem, calc(100% - 3.2rem));
  max-width: none;
  max-height: calc(100% - 3.2rem);
  margin: auto;
  padding: 3rem;
  border: 0;
  border-radius: 1.6rem;
  background: #fff;
  box-shadow: 0 2rem 6rem rgba(19, 38, 29, 0.22);
  color: #25352a;
  font-size: 1.6rem;
  overflow: auto;

  &::backdrop { background: rgba(15, 30, 23, 0.6); }
  & * { font-size: inherit; }
  .dialog-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 1.6rem; }
  h2 { font-size: 2.2rem; line-height: 1.4; font-weight: 800; }
  #document-update-description { margin-top: 0.8rem; color: #53665a; font-size: max(1.4rem, 14px); line-height: 1.6; }
  .close-button { display: grid; place-items: center; flex: 0 0 44px; width: 44px; height: 44px; border-radius: 50%; background: #f0f5f1; color: #385943; cursor: pointer; }
  .close-button:hover:not(:disabled) { background: #e2eee5; }
  .close-button svg { width: 2rem; height: 2rem; }
  .close-button:disabled { opacity: 0.5; cursor: not-allowed; }
  .document-card { display: flex; align-items: flex-start; gap: 1.4rem; margin-top: 2.4rem; padding: 1.6rem; border: 1px solid #dce8df; border-radius: 1rem; background: #f5f9f6; }
  .document-card img { flex: 0 0 3rem; width: 3rem; height: 3rem; }
  .document-card div { min-width: 0; }
  .document-card span { display: block; margin-bottom: 0.4rem; color: #536b5a; font-size: max(1.2rem, 12px); font-weight: 700; }
  .document-card p { color: #263d2e; font-size: max(1.4rem, 14px); font-weight: 700; line-height: 1.6; overflow-wrap: anywhere; }
  .file-field { display: grid; gap: 0.8rem; margin-top: 2.4rem; }
  .file-field label { font-size: max(1.5rem, 14px); font-weight: 700; }
  .file-picker { position: relative; display: flex; align-items: center; gap: 1.2rem; min-height: 5.6rem; padding: 0.8rem; border: 1px solid #b8cabc; border-radius: 0.8rem; background: #fff; }
  .file-picker:focus-within { outline: 3px solid #30794b; outline-offset: 3px; }
  .file-picker-button { flex: 0 0 auto; padding: 1rem 1.4rem; border-radius: 0.5rem; background: #e8f1ea; color: #315b3c; font-size: max(1.4rem, 14px); font-weight: 700; }
  .file-name { min-width: 0; color: #3c5042; font-size: max(1.4rem, 14px); line-height: 1.4; overflow-wrap: anywhere; }
  .file-picker input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
  .file-picker input:disabled { cursor: not-allowed; }
  .file-field p { color: #53665a; font-size: max(1.3rem, 13px); line-height: 1.5; }
  button:focus-visible { outline: 3px solid #30794b; outline-offset: 3px; }

  @media (max-width: 560px) {
    padding: 2rem;
    h2 { font-size: 2rem; }
    .document-card { margin-top: 2rem; }
  }
`

const DialogActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  margin-top: 2.8rem;
  button { min-height: max(4.8rem, 44px); padding: 1rem 2rem; border: 1px solid #b8cabc; border-radius: 0.7rem; background: #fff; color: #315b3c; font-size: max(1.5rem, 14px); font-weight: 700; cursor: pointer; }
  button:hover:not(:disabled) { background: #f0f5f1; }
  button[type='submit'] { border-color: #507c5c; background: #507c5c; color: #fff; }
  button[type='submit']:hover:not(:disabled) { border-color: #3d6247; background: #3d6247; }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  @media (max-width: 560px) {
    flex-direction: column-reverse;
    button { width: 100%; }
  }
`

const Span = styled.span`
    color: #FF947A;
    font-size: 1.4rem;
    font-weight: 700;
    margin-left: 1rem;
`


export default Docs