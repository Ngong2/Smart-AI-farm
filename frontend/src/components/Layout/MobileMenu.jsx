import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { FiMenu, FiX } from 'react-icons/fi';

export default function MobileMenu({ title, children }) {
  const dialog = useRef(null);
  const { key } = useLocation();

  useEffect(() => {
    const menu = dialog.current;
    const desktop = window.matchMedia('(min-width: 64rem)');
    const close = () => menu.close();
    close();
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, [key]);

  return (
    <>
      <button type="button" className="mobile-menu-button lg:hidden" aria-label="Open navigation" aria-haspopup="dialog" onClick={() => dialog.current.showModal()}>
        <FiMenu size={22} aria-hidden="true" />
      </button>
      <dialog ref={dialog} className="mobile-menu" aria-label={title} onClick={(event) => {
        if (event.target === event.currentTarget || event.target.closest('a')) dialog.current.close();
      }}>
        <div className="mobile-menu-content">
          <div className="mobile-menu-heading">
            <strong>{title}</strong>
            <button type="button" className="mobile-menu-button" aria-label="Close navigation" onClick={() => dialog.current.close()}>
              <FiX size={22} aria-hidden="true" />
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
