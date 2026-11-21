import type { ReactNode } from 'react';
import { BookImage, FigureFrame } from './Figure';

/** Keep the full desktop artwork; supply readable native text/panels on narrow pages. */
export function ResponsiveFigure({
  src,
  alt,
  phone,
  children,
  className,
  hidden,
}: {
  className?: string;
  hidden?: boolean;
  src: string;
  alt: string;
  phone: ReactNode;
  children?: ReactNode;
}) {
  return (
    <FigureFrame
      alt={alt}
      hidden={hidden}
      className={`responsive-figure${className ? ` ${className}` : ''}`}
      media={
        <>
          <div className="figure-wide">
            <BookImage src={src} alt={alt} />
          </div>
          <div className="figure-narrow image-plate">{phone}</div>
        </>
      }
    >
      {children}
    </FigureFrame>
  );
}
