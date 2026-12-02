import React, { useEffect, useMemo, useState } from 'react'
import styled from 'styled-components'
import { getAdminAuthHeaders } from '../services/adminAuth'
import { declarationColumns, declarationDisplayValue, declarationTextFields, filterDeclarations } from '../services/declarationFilters'

const blankRanges = { weightMin: '', weightMax: '', daysMin: '', daysMax: '' }

export default function ReservoirDeclarations({ onDeleted }) {
  const [declarations, setDeclarations] = useState([])
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [fields, setFields] = useState({})
  const [ranges, setRanges] = useState(blankRanges)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const response = await fetch('/api/reservoirs?action=declarations', {
          headers: getAdminAuthHeaders(), signal: controller.signal,
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'დეკლარაციების მიღება ვერ მოხერხდა')
        setDeclarations(result.declarations)
      } catch (loadError) {
        if (!controller.signal.aborted) setError(loadError.message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [attempt])

  const { results: filtered, error: filterError } = useMemo(
    () => filterDeclarations(declarations, { search, from, to, fields, ...ranges }),
    [declarations, search, from, to, fields, ranges],
  )

  const clearFilters = () => {
    setSearch('')
    setFrom('')
    setTo('')
    setFields({})
    setRanges(blankRanges)
  }

  const deleteDeclaration = async (entry) => {
    if (!window.confirm(`წაიშალოს დეკლარაცია C${entry.declaration_number}/${entry.declaration_year}? მისი წონა გამოაკლდება რეზერვუარის ნაშთს; თუ ნაშთი ნაკლებია, განულდება.`)) return
    setDeleting(true)
    setDeleteError('')
    try {
      const response = await fetch('/api/reservoirs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ action: 'deleteDeclaration', id: entry.id }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'დეკლარაციის წაშლა ვერ მოხერხდა')
      setDeclarations((current) => current.filter((item) => item.id !== entry.id))
      await onDeleted()
    } catch (deleteFailure) {
      setDeleteError(deleteFailure.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Section>
      <h1>დეკლარაციები</h1>
      <Filters>
        <label>ძებნა<input type='search' value={search} onChange={(event) => setSearch(event.target.value)} placeholder='მოძებნეთ ნებისმიერი ველით' /></label>
        <label>თარიღიდან<input type='date' value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>თარიღამდე<input type='date' value={to} onChange={(event) => setTo(event.target.value)} /></label>
      </Filters>
      <AdvancedFilters>
        <summary>ფილტრები ყველა ველით</summary>
        <Filters>
          {declarationTextFields.map(([key, label]) => <label key={key}>{label}
            <input type='search' value={fields[key] || ''} onChange={(event) => setFields((current) => ({ ...current, [key]: event.target.value }))} />
          </label>)}
          {[['weightMin', 'წონა, ტონა — მინ.'], ['weightMax', 'წონა, ტონა — მაქს.'],
            ['daysMin', 'დასაწყობების დღეები — მინ.'], ['daysMax', 'დასაწყობების დღეები — მაქს.']].map(([key, label]) =>
            <label key={key}>{label}
              <input type='text' inputMode={key.startsWith('weight') ? 'decimal' : 'numeric'} value={ranges[key]} onChange={(event) => setRanges((current) => ({ ...current, [key]: event.target.value }))} />
            </label>)}
        </Filters>
      </AdvancedFilters>
      <ClearButton type='button' onClick={clearFilters}>ფილტრების გასუფთავება</ClearButton>
      {filterError && <Message role='alert'>{filterError}</Message>}
      {deleteError && <Message role='alert'>{deleteError}</Message>}
      {error && <Message role='alert'>{error} <button type='button' onClick={() => setAttempt((value) => value + 1)}>ხელახლა ცდა</button></Message>}
      {loading ? <Message>იტვირთება...</Message> : !error && <>
        {!filterError && <Message aria-live='polite'>ნაპოვნია: {filtered.length}</Message>}
        {!filterError && (filtered.length === 0 ? <Message>დეკლარაციები ვერ მოიძებნა.</Message> : <TableScroll tabIndex={0} role='region' aria-label='დეკლარაციების ცხრილი'>
          <Table>
            <thead><tr>{declarationColumns.map(([key, label]) => <th scope='col' key={key}>{label}</th>)}<th scope='col'>მოქმედება</th></tr></thead>
            <tbody>{filtered.map((entry) => <tr key={entry.id}>{declarationColumns.map(([key]) => <td key={key}>
              {declarationDisplayValue(entry, key)}
            </td>)}<td><DeleteButton type='button' disabled={deleting} aria-label={`წაშლა: C${entry.declaration_number}/${entry.declaration_year}`} onClick={() => deleteDeclaration(entry)}>წაშლა</DeleteButton></td></tr>)}</tbody>
          </Table>
        </TableScroll>)}
      </>}
    </Section>
  )
}

const Section = styled.section`background:#fff; border-radius:1rem; padding:2rem; min-width:0; h1{font-size:2.4rem;}`
const Filters = styled.div`display:flex; flex-wrap:wrap; gap:1.2rem; margin:1.5rem 0; label{display:grid; gap:.5rem; flex:1 1 16rem; min-width:0; font-size:1.2rem; font-weight:600;} input{width:100%; min-width:0; padding:1rem; border:1px solid #dce5e9; border-radius:.7rem; font-size:1.3rem; color:#233446;} input:focus-visible{outline:2px solid #16866e;}`
const AdvancedFilters = styled.details`summary{font-size:1.3rem; color:#16866e; font-weight:600; cursor:pointer;} summary:focus-visible{outline:2px solid #16866e; outline-offset:2px;}`
const ClearButton = styled.button`padding:.8rem 1.2rem; margin-top:1rem; border-radius:.7rem; background:#e2f5ef; color:#16866e; font-size:1.3rem; font-weight:600; cursor:pointer; &:hover{background:#c9ebe1;} &:focus-visible{outline:2px solid #16866e;}`
const DeleteButton = styled.button`padding:.8rem 1.2rem; border-radius:.7rem; background:#fff1f2; color:#b42331; font-size:1.3rem; font-weight:600; cursor:pointer; &:hover{background:#fee2e2;} &:disabled{opacity:.5; cursor:wait;} &:focus-visible{outline:2px solid #b42331;}`
const Message = styled.p`font-size:1.3rem; color:#526774; margin:1rem 0; button{background:none; color:#16866e; text-decoration:underline; cursor:pointer; font-size:inherit;}`
const TableScroll = styled.div`max-width:100%; overflow:auto; &:focus-visible{outline:2px solid #16866e;}`
const Table = styled.table`border-collapse:collapse; width:100%; font-size:1.3rem; th,td{font-size:1.3rem; text-align:left; padding:1rem; border-bottom:1px solid #edf2f5; min-width:12rem; vertical-align:top;} th{background:#f4f8f7; color:#526774;} td{overflow-wrap:anywhere;}`
