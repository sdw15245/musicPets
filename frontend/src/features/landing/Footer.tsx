import BrandLogo from '../../shared/components/BrandLogo'
// 랜딩 페이지 푸터. 저작권 / 링크 표시.
function Footer() {
  return (
    <footer className="wf-footer">
      <BrandLogo compact />
      <nav className="footer-links" aria-label="푸터">
        <a className="nav-link" href="#top">맨 위로</a>
        <a className="nav-link" href="mailto:hello@musicpets.app">문의</a>
      </nav>
      <div>© 2026 MusicPets</div>
    </footer>
  )
}

export default Footer
