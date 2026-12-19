import { snowfall } from './snowfall.js'

const tell = snowfall((answer) => self.postMessage(answer))
self.onmessage = (e) => tell(e.data)
