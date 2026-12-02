import React, { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import CategoryHeader from './CategoryHeader'
import measureIcon from '../assets/measure.svg'


const Measurment = () => {
  const [docNum, setDocNum] = useState(null)
  const [realNum, setRealNum] = useState(null)
  const [residualNum, setResidualNum] = useState(null)

  const inputEl1 = useRef(null)
  const inputEl2 = useRef(null)
  const inputEl3 = useRef(null)

  const updateNonNegativeValue = (setValue, value) => {
    const normalizedValue = value.replace(/,/g, '.')
    if (/^\d*\.?\d*$/.test(normalizedValue)) {
      setValue(normalizedValue)
    }
  }

  const effectiveRealNum = residualNum === null || residualNum === ''
    ? realNum
    : Number(realNum || 0) + Number(residualNum)
  const hasResidualValue = residualNum !== null && residualNum !== ''
  const measuredTotal = Number(realNum || 0) + Number(residualNum || 0)
  let difference = Math.abs(docNum-effectiveRealNum).toFixed(0)
  let percentage = Math.abs(((docNum-effectiveRealNum)/docNum) * 100).toFixed(2)

  const handleFocus = (event) => event.target.select();

  useEffect(() => {
    const callback = (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return

      const inputs = [inputEl1, inputEl2, inputEl3]
      const clearValues = [setDocNum, setRealNum, setResidualNum]
      const currentIndex = inputs.findIndex(({ current }) => current === document.activeElement)
      const nextIndex = currentIndex + (e.key === 'ArrowRight' ? 1 : -1)

      if (currentIndex === -1 || nextIndex < 0 || nextIndex >= inputs.length) return

      e.preventDefault()
      clearValues[nextIndex]('')
      inputs[nextIndex].current?.focus()
    }

    document.addEventListener('keydown', callback)
    return () => document.removeEventListener('keydown', callback)
  }, [])

   
  return (
    <Container>
        <CategoryHeader
          title='აზომვის ცდომილება'
          description='ნავთობისა და ნავთობპროდუქტების რაოდენობის გაზომვის მეთოდების დასაშვები ცდომილების ნორმები'
          icon={measureIcon}
        />
        <TableScroll><Table $hasSummary={hasResidualValue}>
          <Tr>
            <Th colSpan={3}>ნავთობპროდუქტების რაოდენობა</Th>
            <Th colSpan={2}>ცდომილება</Th>
          </Tr>
          <Tr>
            <Td>დოკუმენტურად</Td>
            <Td>ფაქტიურად</Td>
            <Td>ნარჩენი</Td>
            <Td>რაოდენობრივად</Td>
            <Td>პროცენტულად</Td>
          </Tr>
          <Tr>
            <TdInp>
              <Input ref={inputEl1} type='text' inputMode='decimal' onChange={(e) => updateNonNegativeValue(setDocNum, e.target.value)} value={docNum} onFocus={handleFocus}/>
            </TdInp>
            <TdInp>
              <Input ref={inputEl2} type='text' inputMode='decimal' onChange={(e) => updateNonNegativeValue(setRealNum, e.target.value)} value={realNum} onFocus={handleFocus}/>
            </TdInp>
            <TdInp>
              <Input ref={inputEl3} type='text' inputMode='decimal' onChange={(e) => updateNonNegativeValue(setResidualNum, e.target.value)} value={residualNum} onFocus={handleFocus}/>
            </TdInp>
            <TdRes norm={percentage < 0.5 ? true : false }>{difference + ' კგ'} </TdRes>
            <TdRes norm={percentage < 0.5 ? true : false }>{percentage === 'Infinity' ? '' : isNaN(percentage) ? (0 + '%') : (percentage + ' %')}</TdRes>
          </Tr>
          {hasResidualValue && (
            <TotalRow>
              <TotalOffset />
              <TdTotal colSpan={2}>
                ჯამი: <strong>{measuredTotal.toLocaleString('ka-GE', { maximumFractionDigits: 10 })} კგ</strong>
              </TdTotal>
            </TotalRow>
          )}
        </Table></TableScroll>
        <H2>აზომვის მეთოდები</H2>
        <TableScroll><Table>
          <Tr>
            <Th colSpan={2}>პირდაპირი მეთოდი</Th>
          </Tr>          
          <Tr>
            <Td>100 ტონამდე ნავთობპროდუქტების ნეტო მასის, ასევე ბიტუმების ნეტო მასის გაზომვის ცდომილება</Td>
            <TdCond norm={percentage < 0.5 ? true : false }>&#xb1;0.5%</TdCond>
          </Tr>
          <Tr>
            <Td>პლასტიკური საცხების ნეტო მასის გაზომვის ცდომილება</Td>
            <TdCond norm={percentage < 0.3 ? true : false }>&#xb1;0.3%</TdCond>
          </Tr>
        </Table></TableScroll>
        <TableScroll><Table>
          <Tr>
            <Th colSpan={3}>არაპირდაპირი მეთოდი</Th>
          </Tr>
          
          <Tr>
            <Td rowSpan={4} style={{fontWeight: 700}}>დინამიური მეთოდი</Td>
            <Td>ნავთობის ბრუტო მასის გაზომვის ცდომილება</Td>
            <TdCond norm={percentage < 0.25 ? true : false }>&#xb1;0.25%</TdCond>
          </Tr>
          <Tr>
            <Td>ნავთობის ნეტო მასის გაზომვის ცდომილება</Td>
            <TdCond norm={percentage < 0.35 ? true : false }>&#xb1;0.35%</TdCond>
          </Tr>
          <Tr>
            <Td>ნავთობპროდუქტების ნეტო მასის გაზომვის ცდომილება 100 ტონიდან ზევით</Td>
            <TdCond norm={percentage < 0.5 ? true : false }>&#xb1;0.5%</TdCond>
          </Tr>  
          <Tr>
            <Td>100 ტონამდე ნავთობპროდუქტების და ნარჩენი ნავთობპროდუქტების ნეტო მასის გაზომვის ცდომილება</Td>
            <TdCond norm={percentage < 0.8 ? true : false }>&#xb1;0.8%</TdCond>
          </Tr>

          <Tr>
            <Td rowSpan={2} style={{fontWeight: 700}}>სტატიკური მეთოდი</Td>
            <Td>ნავთობის, ნავთობპროდუქტების და ბიტუმების ნეტო მასის გაზომვის ცდომილება 100 ტონიდან ზევით</Td>
            <TdCond norm={percentage < 0.5 ? true : false }>&#xb1;0.5%</TdCond>
          </Tr>
          <Tr>
            <Td>100 ტონამდე ნავთობპროდუქტების და ნარჩენი ნავთობპროდუქტების ნეტო მასის გაზომვის ცდომილება</Td>
            <TdCond norm={percentage < 0.8 ? true : false }>&#xb1;0.8%</TdCond>
          </Tr>

          <Tr>
            <Td rowSpan={2} style={{fontWeight: 700}}>ჰიდროსტატიკური მეთოდი</Td>
            <Td>ნავთობის და ნავთობპროდუქტების ნეტო მასის გაზომვის ცდომილება 100 ტონიდან ზევით</Td>
            <TdCond norm={percentage < 0.5 ? true : false }>&#xb1;0.5%</TdCond>
          </Tr>
          <Tr>
            <Td>100 ტონამდე ნავთობპროდუქტების და ნარჩენი ნავთობპროდუქტების ნეტო მასის გაზომვის ცდომილება</Td>
            <TdCond norm={percentage < 0.8 ? true : false }>&#xb1;0.8%</TdCond>
          </Tr>

        </Table></TableScroll>
        
    </Container>
  )
}



export const Container = styled.div`
    display: flex;
  width: 100%;
  min-width: 0;
    flex-direction: column;
    align-items: center;
    justify-content: center;
`

export const TableScroll = styled.div`
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
`

export const H2 = styled.h2`
  margin-top: 7rem;
  font-size: 2.4rem;
  font-weight: 800;
  max-width: 125rem;
  text-align: center;
  /* color: #1aac83; */
`

export const H4 = styled.h4`
  margin-top: 4rem;
  font-size: 2rem;
  font-weight: 600;
  max-width: 125rem;
  text-align: center;
`

export const Table = styled.table`
  width: 100%;
  min-width: 64rem;
  height: 100%;
  border: solid 2px gray;
  border-bottom: ${props => props.$hasSummary ? 'none' : 'solid 2px gray'};
  margin-top: 5rem;
  border-collapse: collapse;

  @media (max-width: 640px) {
    min-width: 52rem;
  }
`

export const Th = styled.th`
  font-size: 2rem;
  border: solid 2px gray;
  text-align: center;
  padding: 1rem;
`
export const Td = styled.td`
  font-size: 2rem;
  border: solid 2px gray;
  text-align: center;
  padding: 1rem;
`

const TdRes = styled.td`
  font-size: 2rem;
  border: solid 2px gray;
  text-align: center;
  padding: 1rem;
  color: ${props => props.norm === true ? '#1aac83' : '#e7195a'};
  font-weight: 900;
`

const TdTotal = styled.td`
  font-size: 1.6rem;
  border: solid 2px gray;
  text-align: center;
  padding: 1rem;
  color: #1aac83;
  white-space: nowrap;

  strong {
    font-size: inherit;
    font-weight: 900;
  }
`

export const TdInp = styled.td`
  font-size: 2rem;
  border: solid 2px gray;
  text-align: center;  
`

const TotalOffset = styled(TdInp)`
  border-left: hidden;
  border-right: none;
  border-bottom: hidden;
`

const TdCond = styled.td`
  font-size: 2rem;
  border: solid 2px gray;
  text-align: center;
  padding: 1rem;
  background: ${props => props.norm === true ? '#1aac83' : '#e7195a'};
`

export const Tr = styled.tr`
  border: solid 2px gray;
  height:100%;
`

const TotalRow = styled(Tr)`
  border: none;
`

export const Input = styled.input`
  font-size: 2rem;
  font-weight: 900;
  width: 100%;
  height: 100%;
  padding-inline: 5rem;  
  &:focus{
    outline: none;
    box-shadow: inset 0 0 0 3px #1aac83;
    background: #FFE2E5;
  }
`

export const Hr = styled.hr`
    margin-top: 3rem;
    width: 100%;    
    border: 0;
    height: 3px;
    background-image: linear-gradient(to right, rgba(0, 0, 0, 0), rgb(26, 172, 131), rgba(0, 0, 0, 0));
`
export default Measurment