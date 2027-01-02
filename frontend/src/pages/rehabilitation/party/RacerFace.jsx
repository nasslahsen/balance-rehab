import bo from "../../../assets/party/bo.webp";
import kiko from "../../../assets/party/kiko.webp";
import mocha from "../../../assets/party/mocha.webp";
import you from "../../../assets/party/you.webp";

const FACES = { you, kiko, mocha, bo };
const COLORS = { you: "#FFB489", kiko: "#FFE08A", mocha: "#9FE0D2", bo: "#AFCFFF" };

export function RacerFace({ id, className = "" }) {
  return <img src={FACES[id]} alt="" className={`max-w-none rounded-full object-cover ${className}`} style={{ backgroundColor: COLORS[id] }} />;
}
