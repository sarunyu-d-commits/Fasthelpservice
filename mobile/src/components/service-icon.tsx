import { SvgXml } from "react-native-svg";

import { serviceIconSvg } from "@/lib/service-icons";

export function ServiceIcon({
  slug,
  size = 40,
}: {
  slug?: string | null;
  size?: number;
}) {
  return <SvgXml xml={serviceIconSvg(slug)} width={size} height={size} />;
}
