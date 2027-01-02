import bo from "../../../assets/party/bo.webp";
import kiko from "../../../assets/party/kiko.webp";
import you from "../../../assets/party/you.webp";
import zuzu from "../../../assets/party/zuzu.webp";

const FACES = { you, zuzu, kiko, bo };
const COLORS = { you: "#FFB489", zuzu: "#9FE0D2", kiko: "#FFE08A", bo: "#AFCFFF" };

export function RacerFace({ id, className = "" }) {
  return <img src={FACES[id]} alt="" className={`max-w-none rounded-full object-cover ${className}`} style={{ backgroundColor: COLORS[id] }} />;
}
