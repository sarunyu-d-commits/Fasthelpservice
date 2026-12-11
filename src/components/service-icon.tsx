import { serviceIconSvg } from "@/lib/service-icons";

const DATA_URIS = new Map<string, string>();

function iconDataUri(slug?: string | null) {
  const key = slug ?? "default";
  const cached = DATA_URIS.get(key);
  if (cached) return cached;

  const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    serviceIconSvg(slug),
  )}`;
  DATA_URIS.set(key, uri);
  return uri;
}

export function ServiceIcon({
  slug,
  className = "size-8",
  alt = "",
}: {
  slug?: string | null;
  className?: string;
  alt?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={iconDataUri(slug)}
      alt={alt}
      className={`object-contain ${className}`}
      draggable={false}
      loading="lazy"
    />
  );
}
