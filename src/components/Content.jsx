import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { ContentDivSty, ContentSty } from '../styledComponents/StyledComponents'
import Header from './Header'
import { Route, Routes, useLocation } from 'react-router-dom'
import Measurment from './Measurment'
import Wastage from './Wastage'
import OilPrice from './OilPrice'
import Docs from './Docs'
import Terminals from './Terminals'
import SanctionedVessels from './SanctionedVessels'
import Map, { getVesselCountryName } from './Map'
import ExportModule from './ExportModule'
import InvoiceManagement from './InvoiceManagement'
import PenaltyCalculator from './PenaltyCalculator'
import TankFarm3D from './TankFarm3D'
import Chatbot from './Chatbot'
import { subscribeToBatumiVessels } from '../services/ais'
import {
  deleteNotifications,
  fetchNotifications,
  getNotificationClientId,
  markNotificationSeen as markNotificationSeenRequest,
} from '../services/notificationsApi'

const Tests = lazy(() => import('./Tests'))
const GasolineQuality = lazy(() => import('./GasolineQuality'))

const SITE_URL = 'https://oil-dashboard.vercel.app'
const ROUTE_METADATA = {
  '/': {
    title: 'ბათუმის ნავთობტერმინალის მართვის პლატფორმა | Oil Dashboard',
    description: 'ბათუმის ნავთობტერმინალის ოპერაციული dashboard: ნავთობპროდუქტების ფასები, ტერმინალები, დოკუმენტები და გემების ცოცხალი რუკა.',
  },
  '/wastage': {
    title: 'ბუნებრივი დანაკარგები | Oil Dashboard',
    description: 'ნავთობპროდუქტების ბუნებრივი დანაკარგების ნორმები და გამოთვლები ბათუმის ნავთობტერმინალისთვის.',
  },
  '/oilprice': {
    title: 'ნავთობპროდუქტების ფასები | Oil Dashboard',
    description: 'ნავთობპროდუქტების ფასების კონტროლი და მაქსიმალური ფასები კოდების მიხედვით.',
  },
  '/penalty-calculator': {
    title: 'ჯარიმის კალკულატორი | Oil Dashboard',
    description: 'საბაჟო ღირებულების, აქციზისა და დღგ-ის გამოთვლა.',
  },
  '/docs': {
    title: 'დოკუმენტები | Oil Dashboard',
    description: 'ბათუმის ნავთობტერმინალის ოპერაციებთან დაკავშირებული დოკუმენტები და ცნობარები.',
  },
  '/quality': {
    title: 'ხარისხის შესაბამისობა | Oil Dashboard',
    description: 'ბენზინის ხარისხის მაჩვენებლების შედარება საქართველოს სტანდარტთან.',
  },
  '/tests': {
    title: 'ტესტები | Oil Dashboard',
    description: 'შრომის, პერსონალურ მონაცემთა და ინფორმაციული უსაფრთხოების კითხვებისა და პასუხების საძიებო ბაზა.',
  },
  '/terminals': {
    title: 'საბაჟო საწყობები და ტერმინალები | Oil Dashboard',
    description: 'ინფორმაცია ბათუმის ნავთობტერმინალის საბაჟო საწყობებისა და ტერმინალების შესახებ.',
  },
  '/sanctioned-vessels': {
    title: 'სანქციები | Oil Dashboard',
    description: 'სანქცირებული გემების და საქონლის საძიებო სია.',
  },
  '/export': {
    title: 'ექსპორტი | Oil Dashboard',
    description: 'ექსპორტის აქტიური ოპერაციების მართვა ბათუმის ნავთობტერმინალში.',
  },
  '/export/archived': {
    title: 'არქივირებული ექსპორტი | Oil Dashboard',
    description: 'არქივირებული საექსპორტო ოპერაციების ნახვა და მართვა.',
  },
  '/export/settings': {
    title: 'ექსპორტის პარამეტრები | Oil Dashboard',
    description: 'ექსპორტის ოპერაციების და გემების პარამეტრების მართვა.',
  },
  '/invoices': {
    title: 'ინვოისების მართვა | Oil Dashboard',
    description: 'ინვოისებისა და გემების ოპერაციული მონაცემების მართვა.',
  },
  '/tank-farm': {
    title: 'რეზერვუარების მართვა | Oil Dashboard',
    description: 'ბათუმის ნავთობტერმინალის რეზერვუარების პარკის 3D ვიზუალიზაცია და დონეების მონიტორინგი.',
  },
  '/livemap': {
    title: 'გემების ცოცხალი რუკა | Oil Dashboard',
    description: 'ბათუმის პორტთან ახლოს მყოფი გემების ცოცხალი რუკა, პოზიციები და პორტამდე მანძილი.',
  },
}

const Content = () => {
  const { pathname } = useLocation()
  const [notifications, setNotifications] = useState([])
  const [notificationError, setNotificationError] = useState('')
  const [pendingSeenIds, setPendingSeenIds] = useState(() => new Set())
  const [notificationClientId] = useState(getNotificationClientId)
  const [liveVessels, setLiveVessels] = useState([])
  const [connectionState, setConnectionState] = useState('connecting')
  const [lastUpdated, setLastUpdated] = useState('')
  const [aisError, setAisError] = useState('')
  const notificationRevision = useRef(0)

  useEffect(() => {
    const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '')
    const metadata = ROUTE_METADATA[normalizedPath]
    const pageTitle = metadata?.title || 'გვერდი ვერ მოიძებნა | Oil Dashboard'
    const description = metadata?.description || 'მოთხოვნილი გვერდი ვერ მოიძებნა.'
    const canonicalUrl = new URL(normalizedPath, SITE_URL).href

    document.documentElement.lang = 'ka'
    document.title = pageTitle
    setMetaContent('description', description)
    setMetaContent('robots', metadata ? 'index,follow' : 'noindex,follow')
    setMetaContent('og:title', pageTitle, 'property')
    setMetaContent('og:description', description, 'property')
    setMetaContent('og:url', canonicalUrl, 'property')
    setCanonicalUrl(canonicalUrl)
  }, [pathname])

  useEffect(() => {
    let isActive = true
    let timer
    const refresh = async () => {
      const revision = notificationRevision.current
      try {
        const savedNotifications = await fetchNotifications(notificationClientId)
        if (isActive && revision === notificationRevision.current) {
          setNotifications(savedNotifications.map(enrichNotification))
          setNotificationError('')
        }
      } catch (error) {
        console.error('[notifications load]', error)
        if (isActive) setNotificationError('შეტყობინებების ჩატვირთვა ვერ მოხერხდა')
      }
      if (isActive) timer = setTimeout(refresh, 20_000)
    }
    refresh()
    return () => {
      isActive = false
      clearTimeout(timer)
    }
  }, [notificationClientId])

  const handleVesselUpdate = useCallback((vessels) => {
    setLiveVessels(vessels)
    setLastUpdated(new Date().toLocaleTimeString())
    setConnectionState(vessels.length > 0 ? 'live' : 'idle')
    setAisError('')
  }, [])

  useEffect(() => {
    const source = subscribeToBatumiVessels(20, handleVesselUpdate, (error) => {
      console.error('[AIS connection]', error)
      setConnectionState('offline')
      setAisError(error.message === 'Vessel exclusions are unavailable'
        ? 'გამორიცხული გემების სია დროებით მიუწვდომელია'
        : 'Open Waters-თან კავშირი დროებით მიუწვდომელია')
    })
    return () => source.close()
  }, [handleVesselUpdate])

  useEffect(() => {
    const timer = setInterval(() => {
      const cutoff = Date.now() - 30 * 60_000
      setLiveVessels((current) => {
        const fresh = current.filter((vessel) => Date.parse(vessel.lastSeen) >= cutoff)
        return fresh.length === current.length ? current : fresh
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const handleClearNotifications = useCallback(async () => {
    notificationRevision.current += 1
    try {
      await deleteNotifications(notificationClientId)
      setNotifications([])
      setNotificationError('')
    } catch (error) {
      console.error('[notifications clear]', error)
      setNotificationError('შეტყობინებების გასუფთავება ვერ მოხერხდა')
    } finally {
      notificationRevision.current += 1
    }
  }, [notificationClientId])

  const handleMarkNotificationSeen = useCallback(async (notificationId) => {
    notificationRevision.current += 1
    setPendingSeenIds((current) => new Set(current).add(notificationId))
    try {
      await markNotificationSeenRequest(notificationClientId, notificationId)
      setNotifications((current) => current.filter(
        (notification) => notification.id !== notificationId
      ))
      setNotificationError('')
    } catch (error) {
      console.error('[notifications mark seen]', error)
      setNotificationError('შეტყობინების ნახულად მონიშვნა ვერ მოხერხდა')
    } finally {
      notificationRevision.current += 1
      setPendingSeenIds((current) => {
        const next = new Set(current)
        next.delete(notificationId)
        return next
      })
    }
  }, [notificationClientId])

  const handleVesselDismissed = useCallback((vessel) => {
    setLiveVessels((currentVessels) => currentVessels.filter((item) => {
      if (vessel.mmsi) return String(item.mmsi) !== String(vessel.mmsi)
      return String(item.shipName ?? '').trim().toUpperCase() !==
        String(vessel.shipName ?? '').trim().toUpperCase()
    }))
  }, [])

  return (
    <ContentSty>
        <Header
          notifications={notifications}
          notificationError={notificationError}
          pendingSeenIds={pendingSeenIds}
          onClearNotifications={handleClearNotifications}
          onMarkNotificationSeen={handleMarkNotificationSeen}
        />
        <ContentDivSty>
          <Routes>
            <Route path='/' element={<Measurment/>}/>
            <Route path='/wastage' element={<Wastage/>}/>
            <Route path='/oilprice' element={<OilPrice/>}/>
            <Route path='/penalty-calculator' element={<PenaltyCalculator/>}/>
            <Route path='/docs' element={<Docs/>}/>
            <Route path='/quality' element={<Suspense fallback={<div>იტვირთება...</div>}><GasolineQuality/></Suspense>}/>
            <Route path='/tests' element={<Suspense fallback={<div>იტვირთება...</div>}><Tests/></Suspense>}/>
            <Route path='/terminals' element={<Terminals/>}/>
            <Route path='/sanctioned-vessels' element={<SanctionedVessels/>}/>
            <Route path='/export' element={<ExportModule tab='active'/>}/>
            <Route path='/export/archived' element={<ExportModule tab='archived'/>}/>
            <Route path='/export/settings' element={<ExportModule tab='settings'/>}/>
            <Route path='/invoices' element={<InvoiceManagement/>}/>
            <Route path='/tank-farm' element={<TankFarm3D/>}/>
            <Route
              path='/livemap'
              element={(
                <Map
                  vessels={liveVessels}
                  connectionState={connectionState}
                  lastUpdated={lastUpdated}
                  aisError={aisError}
                  onVesselDismissed={handleVesselDismissed}
                />
              )}
            />
          </Routes>
        </ContentDivSty>
        <Chatbot />
    </ContentSty>
  )
}

function enrichNotification(notification) {
  return {
    ...notification,
    flag: getVesselCountryName(notification.mmsi) || notification.flag,
  }
}

function setMetaContent(name, content, attribute = 'name') {
  let meta = document.head.querySelector(`meta[${attribute}="${name}"]`)
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute(attribute, name)
    document.head.append(meta)
  }
  meta.setAttribute('content', content)
}

function setCanonicalUrl(url) {
  let canonical = document.head.querySelector('link[rel="canonical"]')
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.rel = 'canonical'
    document.head.append(canonical)
  }
  canonical.href = url
}

export default Content