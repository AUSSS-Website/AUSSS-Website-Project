// Every piece of the holiday theme, by the name a page asks for it with
// (<Seasonal name="..." />). This file and what it imports are one chunk,
// fetched the first time the ribbon is pulled.
import './holiday.css'

export { default as shell } from './HolidayShell.jsx'
export { default as navLights } from './NavLights.jsx'
export { default as footerGarland } from './FooterGarland.jsx'
export { default as tree } from './TreeBand.jsx'
export { default as snowDrift } from './SnowDrift.jsx'
export {
  sprig,
  heroFlourish,
  hangingBauble,
  waxSeal,
  ribbonTag,
  cartFlourish,
  upcomingStar,
  bookmark,
  quizUnwrap,
} from './accents/accents.jsx'
