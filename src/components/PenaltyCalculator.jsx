import React, { useRef, useState } from 'react'
import styled from 'styled-components'
import CategoryHeader from './CategoryHeader'
import calculatorIcon from '../assets/calculator.svg'

const initialValues = {
  quantity: '',
  customsValue: '',
  exciseRate: '',
}

const initialDateValues = {
  deadline: '',
  announcementDate: '',
}

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000

const formatNumber = (value) => value.toLocaleString('ka-GE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const formatDate = (value) => {
  const [year, month, day] = value.split('-')
  return `${day}.${month}.${year}`
}

const formatCurrency = (value) => `${value.toLocaleString('ka-GE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})} ლარი`

const NaturalLossCalculator = () => {
  const [values, setValues] = useState({ quantity: '', lossPercent: '' })
  const quantity = Number(values.quantity)
  const lossPercent = Number(values.lossPercent)
  const hasCalculation = values.quantity !== '' && values.lossPercent !== '' &&
    Number.isFinite(quantity) && Number.isFinite(lossPercent) &&
    quantity >= 0 && lossPercent >= 0
  const maximumLoss = hasCalculation
    ? (quantity * lossPercent / 100).toLocaleString('ka-GE', { maximumFractionDigits: 6 })
    : null

  const updateValue = (event) => {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value.replace(/,/g, '.') }))
  }

  return (
    <CardGroup>
      <Card>
        <CardHeading>
          <CalculatorBadge aria-hidden='true'>
            <CalculatorIcon />
          </CalculatorBadge>
          <CardTitle>ბუნებრივი დანაკარგის კალკულატორი</CardTitle>
        </CardHeading>

        <Fields>
          <Field>
            <Label htmlFor='natural-loss-quantity'>საქონლის რაოდენობა, კგ</Label>
            <Input
              id='natural-loss-quantity'
              name='quantity'
              type='text'
              inputMode='decimal'
              placeholder='მაგ. 1000'
              value={values.quantity}
              onClick={() => setValues((current) => ({ ...current, quantity: '' }))}
              onChange={updateValue}
            />
          </Field>
          <Field>
            <Label htmlFor='natural-loss-percent'>ბუნებრივი დანაკარგის %</Label>
            <Input
              id='natural-loss-percent'
              name='lossPercent'
              type='text'
              inputMode='decimal'
              placeholder='მაგ. 0.5'
              value={values.lossPercent}
              onClick={() => setValues((current) => ({ ...current, lossPercent: '' }))}
              onChange={updateValue}
            />
          </Field>
          <ClearButton
            type='button'
            onClick={() => setValues({ quantity: '', lossPercent: '' })}
            aria-label='მონაცემების გასუფთავება'
            title='მონაცემების გასუფთავება'
          >
            <ClearIcon aria-hidden='true' />
            მონაცემების გასუფთავება
          </ClearButton>
        </Fields>
      </Card>

      <Card>
        <ResultsTitle>გამოთვლის შედეგები</ResultsTitle>
        <ResultList>
          <ResultRow $total>
            <Step>1</Step>
            <ResultDetails>
              <ResultLabel>ბუნებრივი დანაკარგის მაქსიმალური ნორმა</ResultLabel>
            </ResultDetails>
            <ResultAmount $total>{hasCalculation ? maximumLoss : '—'}</ResultAmount>
          </ResultRow>
        </ResultList>
      </Card>
    </CardGroup>
  )
}

const PenaltyCalculator = () => {
  const [values, setValues] = useState(initialValues)
  const [dateValues, setDateValues] = useState(initialDateValues)
  const [activeCalculator, setActiveCalculator] = useState('tax')
  const tabRefs = useRef({})
  const quantity = Number(values.quantity)
  const customsValue = Number(values.customsValue)
  const exciseRate = Number(values.exciseRate)
  const hasExciseInputs = values.quantity !== '' && values.exciseRate !== ''
  const hasAllInputs = hasExciseInputs && values.customsValue !== ''
  const excise = quantity * exciseRate / 1000
  const vat = (customsValue + excise) * 0.18
  const total = excise + vat
  const hasDateValues = dateValues.deadline !== '' && dateValues.announcementDate !== ''
  const delayedDays = hasDateValues
    ? Math.max(0, Math.round((Date.parse(dateValues.announcementDate) - Date.parse(dateValues.deadline)) / DAY_IN_MILLISECONDS))
    : null
  const latePenalty = delayedDays === null ? null : delayedDays * 50

  const updateValue = (event) => {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  const updateDateValue = (event) => {
    const { name, value } = event.target
    setDateValues((current) => ({ ...current, [name]: value }))
  }

  const handleTabKeyDown = (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return

    const calculators = ['tax', 'delay', 'naturalLoss']
    const currentIndex = calculators.indexOf(activeCalculator)
    const direction = event.key === 'ArrowRight' ? 1 : -1
    const nextTab = calculators[(currentIndex + direction + calculators.length) % calculators.length]
    event.preventDefault()
    setActiveCalculator(nextTab)
    tabRefs.current[nextTab]?.focus()
  }

  return (
    <Page>
      <CategoryHeader
        title='ჯარიმის კალკულატორი'
        description='გამოიყენეთ კალკულატორები იმპორტის გადასახდელების, ვადაგადაცილების ჯარიმისა და ბუნებრივი დანაკარგის გამოსათვლელად'
        icon={calculatorIcon}
      />

      <TabList role='tablist' aria-label='კალკულატორის არჩევა'>
        <TabButton
          ref={(element) => { tabRefs.current.tax = element }}
          id='tax-calculator-tab'
          type='button'
          role='tab'
          aria-controls='tax-calculator-panel'
          aria-selected={activeCalculator === 'tax'}
          tabIndex={activeCalculator === 'tax' ? 0 : -1}
          $active={activeCalculator === 'tax'}
          onClick={() => setActiveCalculator('tax')}
          onKeyDown={handleTabKeyDown}
        >
          იმპორტის გადასახდელები
        </TabButton>
        <TabButton
          ref={(element) => { tabRefs.current.delay = element }}
          id='delay-calculator-tab'
          type='button'
          role='tab'
          aria-controls='delay-calculator-panel'
          aria-selected={activeCalculator === 'delay'}
          tabIndex={activeCalculator === 'delay' ? 0 : -1}
          $active={activeCalculator === 'delay'}
          onClick={() => setActiveCalculator('delay')}
          onKeyDown={handleTabKeyDown}
        >
          ვადაგადაცილება
        </TabButton>
        <TabButton
          ref={(element) => { tabRefs.current.naturalLoss = element }}
          id='natural-loss-calculator-tab'
          type='button'
          role='tab'
          aria-controls='natural-loss-calculator-panel'
          aria-selected={activeCalculator === 'naturalLoss'}
          tabIndex={activeCalculator === 'naturalLoss' ? 0 : -1}
          $active={activeCalculator === 'naturalLoss'}
          onClick={() => setActiveCalculator('naturalLoss')}
          onKeyDown={handleTabKeyDown}
        >
          ბუნებრივი დანაკარგი
        </TabButton>
      </TabList>

      {activeCalculator === 'tax' ? (
        <Content
          id='tax-calculator-panel'
          role='tabpanel'
          aria-labelledby='tax-calculator-tab'
          tabIndex={0}
        >
          <CardGroup>
            <Card>
              <CardHeading>
                <CalculatorBadge aria-hidden='true'>
                  <CalculatorIcon />
                </CalculatorBadge>
                <div>
                  <CardTitle>საწყისი მონაცემები</CardTitle>
                </div>
              </CardHeading>

              <Fields>
                <Field>
                  <Label htmlFor='penalty-quantity'>
                    <span>საქონლის რაოდენობა, კგ</span>
                    <Unit>კილოგრამი</Unit>
                  </Label>
                  <Input
                    id='penalty-quantity'
                    name='quantity'
                    type='number'
                    min='0'
                    step='any'
                    inputMode='decimal'
                    placeholder='მაგ. 1000'
                    value={values.quantity}
                    onChange={updateValue}
                  />
                </Field>
                <Field>
                  <Label htmlFor='penalty-customs-value'>
                    <span>საქონლის საბაჟო ღირებულება</span>
                    <Unit>ლარი</Unit>
                  </Label>
                  <Input
                    id='penalty-customs-value'
                    name='customsValue'
                    type='number'
                    min='0'
                    step='any'
                    inputMode='decimal'
                    placeholder='მაგ. 1000'
                    value={values.customsValue}
                    onChange={updateValue}
                  />
                </Field>
                <Field>
                  <Label htmlFor='penalty-excise-rate'>
                    <span>აქციზის განაკვეთი</span>
                    <Unit>ლარი / ტონა</Unit>
                  </Label>
                  <Input
                    id='penalty-excise-rate'
                    name='exciseRate'
                    type='number'
                    min='0'
                    step='any'
                    inputMode='decimal'
                    placeholder='მაგ. 500'
                    value={values.exciseRate}
                    onChange={updateValue}
                  />
                </Field>
                <ClearButton
                  type='button'
                  onClick={() => setValues({ ...initialValues })}
                  aria-label='მონაცემების გასუფთავება'
                  title='მონაცემების გასუფთავება'
                >
                  <ClearIcon aria-hidden='true' />
                  მონაცემების გასუფთავება
                </ClearButton>
              </Fields>
            </Card>

            <Card>
              <ResultsTitle>გამოთვლის შედეგები</ResultsTitle>
              <ResultList>
                <ResultRow>
                  <Step>1</Step>
                  <ResultDetails>
                    <ResultLabel>აქციზის გადასახადი</ResultLabel>
                    {hasExciseInputs && (
                      <Formula>
                        {formatNumber(quantity)} კგ × ({formatCurrency(exciseRate)} / 1,000 კგ) = {formatCurrency(excise)}
                      </Formula>
                    )}
                  </ResultDetails>
                  <ResultAmount>{hasExciseInputs ? formatCurrency(excise) : '—'}</ResultAmount>
                </ResultRow>
                <ResultRow>
                  <Step>2</Step>
                  <ResultDetails>
                    <ResultLabel>დღგ (18%)</ResultLabel>
                    {hasAllInputs && (
                      <Formula>
                        ({formatCurrency(customsValue)} + {formatCurrency(excise)}) × 18%
                      </Formula>
                    )}
                  </ResultDetails>
                  <ResultAmount>{hasAllInputs ? formatCurrency(vat) : '—'}</ResultAmount>
                </ResultRow>
                <ResultRow $total>
                  <Step>3</Step>
                  <ResultDetails>
                    <ResultLabel>ჯარიმის თანხა</ResultLabel>
                    {hasAllInputs && <Formula>{formatCurrency(excise)} + {formatCurrency(vat)}</Formula>}
                  </ResultDetails>
                  <ResultAmount $total>{hasAllInputs ? formatCurrency(total) : '—'}</ResultAmount>
                </ResultRow>
              </ResultList>
            </Card>
          </CardGroup>
        </Content>
      ) : activeCalculator === 'delay' ? (
        <Content
          id='delay-calculator-panel'
          role='tabpanel'
          aria-labelledby='delay-calculator-tab'
          tabIndex={0}
        >
          <CardGroup>
            <Card>
              <CardHeading>
                <CalculatorBadge aria-hidden='true'>
                  <CalculatorIcon />
                </CalculatorBadge>
                <div>
                  <CardTitle>საწყისი მონაცემები</CardTitle>
                </div>
              </CardHeading>

              <Fields>
                <Field>
                  <Label htmlFor='penalty-deadline'>გამოცხადების ვადა</Label>
                  <Input
                    id='penalty-deadline'
                    name='deadline'
                    type='date'
                    value={dateValues.deadline}
                    onChange={updateDateValue}
                  />
                </Field>
                <Field>
                  <Label htmlFor='penalty-announcement-date'>გამოცხადების თარიღი</Label>
                  <Input
                    id='penalty-announcement-date'
                    name='announcementDate'
                    type='date'
                    value={dateValues.announcementDate}
                    onChange={updateDateValue}
                  />
                </Field>
                <ClearButton
                  type='button'
                  onClick={() => setDateValues({ ...initialDateValues })}
                  aria-label='მონაცემების გასუფთავება'
                  title='მონაცემების გასუფთავება'
                >
                  <ClearIcon aria-hidden='true' />
                  მონაცემების გასუფთავება
                </ClearButton>
              </Fields>
            </Card>

            <Card>
              <ResultsTitle>გამოთვლის შედეგები</ResultsTitle>
              <ResultList>
                <ResultRow>
                  <Step>1</Step>
                  <ResultDetails>
                    <ResultLabel>დაგვიანებული დღეები</ResultLabel>
                    {hasDateValues && (
                      <Formula>
                        {formatDate(dateValues.announcementDate)} − {formatDate(dateValues.deadline)} = {delayedDays} დღე
                      </Formula>
                    )}
                  </ResultDetails>
                  <ResultAmount>{delayedDays === null ? '—' : `${delayedDays} დღე`}</ResultAmount>
                </ResultRow>
                <ResultRow $total>
                  <Step>2</Step>
                  <ResultDetails>
                    <ResultLabel>ჯარიმის თანხა</ResultLabel>
                    {latePenalty !== null && (
                      <Formula>{delayedDays} × 50 ლარი = {latePenalty.toLocaleString('ka-GE')} ლარი</Formula>
                    )}
                  </ResultDetails>
                  <ResultAmount $total>
                    {latePenalty === null ? '—' : `${latePenalty.toLocaleString('ka-GE')} ლარი`}
                  </ResultAmount>
                </ResultRow>
              </ResultList>
            </Card>
          </CardGroup>
        </Content>
      ) : (
        <Content
          id='natural-loss-calculator-panel'
          role='tabpanel'
          aria-labelledby='natural-loss-calculator-tab'
          tabIndex={0}
        >
          <NaturalLossCalculator />
        </Content>
      )}
    </Page>
  )
}

const Page = styled.div`
  width: 100%;
  color: #273142;
`

const Content = styled.div`
  width: 100%;
  max-width: 88rem;
  margin-inline: auto;
`

const TabList = styled.div`
  display: flex;
  width: 100%;
  max-width: 88rem;
  min-width: 0;
  margin: 3rem auto 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;

  @media (max-width: 980px) {
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }
`

const TabButton = styled.button`
  display: flex;
  width: 30rem;
  min-width: 0;
  flex: 1 1 30rem;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  border: 0;
  border-bottom: 3px solid #1aac83;
  border-radius: 0;
  background: transparent;
  color: #273142;
  font-family: 'Poppins';
  font-size: 2rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease;

  ${({ $active }) => $active && `
    border: 3px solid #1aac83;
    border-bottom: none;
    border-radius: 5px 5px 0 0;
    background: #fff;
  `}

  @media (max-width: 980px) {
    width: 30rem;
    flex: 0 0 30rem;
  }

  @media (max-width: 640px) {
    width: 22rem;
    flex-basis: 22rem;
    font-size: 1.5rem;
  }

  &:focus-visible {
    outline: 3px solid rgba(39, 133, 104, 0.25);
    outline-offset: 2px;
  }
`

const CardGroup = styled.div`
  width: 100%;
  margin-top: 0;
  border: 3px solid #1aac83;
  border-top: 0;
  border-radius: 0 0 1.2rem 1.2rem;
  background: #fff;
  overflow: hidden;
`

const Card = styled.section`
  width: 100%;
  padding: 2.2rem;

  & + & {
    border-top: 1px solid #e8eae9;
  }

  @media (max-width: 560px) {
    padding: 1.6rem;
  }
`

const CardHeading = styled.div`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  margin-bottom: 2rem;
`

const ClearButton = styled.button`
  display: inline-flex;
  min-height: 4.4rem;
  justify-self: start;
  align-self: end;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  padding: 0 1.4rem;
  border: 1px solid #278568;
  border-radius: 0.8rem;
  background: #e8f4ef;
  color: #17684f;
  font-size: 1.2rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;

  &:hover {
    border-color: #dfe8e4;
    background: #fee2e2;
    color: #53645d;
  }

  &:focus-visible {
    outline: 3px solid rgba(39, 133, 104, 0.25);
    outline-offset: 2px;
  }

  @media (max-width: 480px) {
    padding: 0 0.8rem;
    font-size: 1.1rem;
  }
`

const ClearIcon = ({ ...props }) => (
  <svg width='18' height='18' viewBox='0 0 24 24' fill='none' {...props}>
    <path d='m3.5 14.5 8-8a2 2 0 0 1 2.8 0l6.2 6.2a2 2 0 0 1 0 2.8l-4.1 4.1H8.2l-4.7-4.7a.3.3 0 0 1 0-.4Z' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round' />
    <path d='m9.2 8.8 6.1 6.1' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' />
  </svg>
)

const CalculatorBadge = styled.span`
  display: grid;
  width: 3.8rem;
  height: 3.8rem;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 0.8rem;
  background: #e8f4ef;
  color: #278568;
`

const CalculatorIcon = () => (
  <svg width='22' height='22' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
    <rect x='5' y='3' width='14' height='18' rx='2' stroke='currentColor' strokeWidth='1.8' />
    <path d='M8 7h8M8 11h2m4 0h2m-8 4h2m4 0h2m-8 3h2m4 0h2' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' />
  </svg>
)

const CardTitle = styled.h2`
  color: #303b4b;
  font-size: 1.6rem;
  font-weight: 700;
`

const Fields = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem;

  @media (max-width: 620px) {
    grid-template-columns: 1fr;
  }
`

const Field = styled.div`
  min-width: 0;
`

const Label = styled.label`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.8rem;
  margin-bottom: 0.6rem;
  color: #4a5564;
  font-size: 1.6rem;
  font-weight: 600;
`

const Unit = styled.span`
  flex-shrink: 0;
  color: #9098a2;
  font-size: 1rem;
  font-weight: 400;
`

const Input = styled.input`
  min-width: 0;
  flex: 1;
  width: 100%;
  min-height: 4rem;
  padding: 0 1.2rem;
  border: 1px solid #dfe3e2;
  border-radius: 0.7rem;
  outline: none;
  background: #fff;
  color: #303b4b;
  font-size: 1.3rem;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:focus-visible {
    border-color: #278568;
    box-shadow: 0 0 0 3px rgba(39, 133, 104, 0.18);
  }
`

const ResultsTitle = styled.h2`
  padding-bottom: 1.2rem;
  border-bottom: 1px solid #e8eae9;
  color: #303b4b;
  font-size: 1.7rem;
  font-weight: 700;
`

const ResultList = styled.div`
  width: 100%;
`

const ResultRow = styled.div`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  min-height: 7rem;
  padding: 1.2rem 0;
  border-bottom: 1px solid #e8eae9;

  &:last-child {
    border-bottom: 0;
  }

  @media (max-width: 560px) {
    flex-wrap: wrap;
  }
`

const Step = styled.span`
  display: grid;
  width: 2.6rem;
  height: 2.6rem;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 0.7rem;
  background: #e8f4ef;
  color: #278568;
  font-size: 1.2rem;
  font-weight: 700;
`

const ResultDetails = styled.div`
  min-width: 0;
  flex: 1;
`

const ResultLabel = styled.p`
  color: #4a5564;
  font-size: 1.3rem;
  font-weight: 600;
`

const Formula = styled.p`
  margin-top: 0.4rem;
  color: #89929d;
  font-size: 1.1rem;
  line-height: 1.5;
`

const ResultAmount = styled.p`
  flex: 0 0 auto;
  color: ${({ $total }) => ($total ? '#278568' : '#303b4b')};
  font-size: 1.4rem;
  font-weight: 700;

  @media (max-width: 560px) {
    margin-left: 3.8rem;
  }
`

export default PenaltyCalculator
