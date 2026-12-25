import './navbar.css'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AppContext'

const Navbar = () => {
  const { address, logIn, logOut } = useAuth()

  return (
    <nav className='home_nav_container'>
      <Link to='/' className="home_nav_left">
        <div className="home_nav_logo"></div>
        <h2 className="home_nav_heading">Fintrust</h2>
      </Link>
      <div className="home_nav_right">
        {address
          ? <>
            <Link to='/lend' className='btn'>LEND</Link>
            <Link to='/borrow' className='btn'>BORROW</Link>
            <button className='btn' onClick={logOut} title={address}>LOG OUT</button>
          </>
          : <button className='btn' onClick={logIn}>LOG IN</button>}
      </div>
    </nav>
  )
}

export default Navbar
