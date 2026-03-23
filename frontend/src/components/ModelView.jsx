import { useModel } from '../contexts/ModelContext'
import AltmanModel      from './models/AltmanModel'
import DupontModel      from './models/DupontModel'
import EvaModel         from './models/EvaModel'
import GsPwmModel       from './models/GsPwmModel'
import DcfModel         from './models/DcfModel'
import MonteCarloModel  from './models/MonteCarloModel'
import CapmModel        from './models/CapmModel'
import BlackScholesModel from './models/BlackScholesModel'
import LboModel         from './models/LboModel'
import CompsModel       from './models/CompsModel'
import PrecedentModel   from './models/PrecedentModel'
import VarModel         from './models/VarModel'
import MarkowitzModel   from './models/MarkowitzModel'
import BscModel         from './models/BscModel'

const MODEL_MAP = {
  altman:       AltmanModel,
  dupont:       DupontModel,
  eva:          EvaModel,
  gspwm:        GsPwmModel,
  dcf:          DcfModel,
  montecarlo:   MonteCarloModel,
  capm:         CapmModel,
  blackscholes: BlackScholesModel,
  lbo:          LboModel,
  comps:        CompsModel,
  precedent:    PrecedentModel,
  var:          VarModel,
  markowitz:    MarkowitzModel,
  bsc:          BscModel,
}

export default function ModelView() {
  const { selectedModel } = useModel()
  const Component = MODEL_MAP[selectedModel]
  if (!Component) return null
  return <Component />
}
