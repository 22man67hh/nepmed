import { useState, type ReactNode } from "react";

interface ExamImageProps {
  image?: string | null;
  className: string;
  fallbackSrc?: string;
  fallback?: ReactNode;
}

export default function ExamImage({ image, className, fallbackSrc, fallback = null }: ExamImageProps) {
  const [failedImage, setFailedImage] = useState<string>();
  const [failedFallback, setFailedFallback] = useState<string>();
  const imageSrc = image && (/^(\/|https?:\/\/|blob:)/i.test(image) ? image : `/${image}`);
  const showImage = imageSrc && imageSrc !== failedImage;
  const src = showImage ? imageSrc : fallbackSrc;

  if (!src || (!showImage && src === failedFallback)) return fallback;

  return (
    <img
      src={src}
      alt=""
      className={className}
      referrerPolicy="no-referrer"
      onError={() => showImage ? setFailedImage(src) : setFailedFallback(src)}
    />
  );
}

export function ExamBackdrop({ image }: Pick<ExamImageProps, "image">) {
  return <ExamImage image={image} className="exam-backdrop" />;
}
