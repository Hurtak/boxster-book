import { useEffect, useRef, type MouseEventHandler } from 'react';
import type { Chapter } from '../book/types';

export function sectionsFor(chapter: Chapter) {
  return [
    ...chapter.headings.filter((h) => h.depth === 2),
    ...(chapter.noteCount ? [{ id: `${chapter.id}/sources`, title: 'Notes and sources', depth: 2 }] : []),
  ];
}
export function ChapterNavigation({
  chapters,
  active,
  section,
  onNavigate,
}: {
  chapters: Chapter[];
  active?: Chapter;
  section: string;
  onNavigate: MouseEventHandler<HTMLElement>;
}) {
  return (
    <nav aria-label="Book chapters" onClick={onNavigate}>
      <ul>
        {chapters.map((chapter) => {
          const current = chapter === active;
          // Every chapter keeps its section list so that opening and closing can animate.
          return (
            <li key={chapter.id}>
              <a href={'#' + chapter.id} aria-current={current ? 'page' : undefined}>
                {chapter.title}
              </a>
              <div className="chapter-sections-frame" inert={!current}>
                <ul className="chapter-sections">
                  {sectionsFor(chapter).map((item) => (
                    <li key={item.id}>
                      <a href={'#' + item.id} aria-current={current && section === item.id ? 'location' : undefined}>
                        {item.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
export function ContentsDialog({
  children,
  open,
  onClose,
}: {
  children: React.ReactNode;
  open: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !dialog.current!.open) {
      dialog.current!.showModal();
      dialog.current!.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'center' });
    } else if (!open && dialog.current!.open) dialog.current!.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="contents-dialog"
      aria-labelledby="dialog-title"
      data-ui=""
      onClose={onClose}
      onClick={(e) => {
        if (
          (e.target as HTMLElement).closest('a') ||
          (e.target === e.currentTarget && e.clientX < e.currentTarget.getBoundingClientRect().left)
        )
          onClose();
      }}
    >
      <div className="dialog-header">
        <h2 id="dialog-title">Contents</h2>
        <button type="button" data-close-contents onClick={onClose}>
          Close
        </button>
      </div>
      <div className="dialog-navigation">{children}</div>
    </dialog>
  );
}
export function Pagination({ chapters, active }: { chapters: Chapter[]; active?: Chapter }) {
  const index = active ? chapters.indexOf(active) : -1;
  return (
    <nav className="chapter-pagination enhanced-only" aria-label="Adjacent chapters" hidden={!active}>
      {active &&
        [-1, 1].map((delta) => {
          const target = chapters[index + delta];
          return (
            <a key={delta} className={delta < 0 ? 'previous' : 'next'} href={target ? '#' + target.id : '#title'}>
              <span>
                {delta < 0 ? '← ' : ''}
                {target ? `Chapter ${target.number}` : 'Cover'}
                {delta > 0 ? ' →' : ''}
              </span>
              {target?.title ?? 'Porsche Boxster 2.9'}
            </a>
          );
        })}
    </nav>
  );
}
