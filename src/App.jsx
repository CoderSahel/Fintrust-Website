import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AppProvider } from './context/AppContext';
import Home from './screens/home/Home';
import Borrow from './screens/borrow/Borrow';
import Lend from './screens/lend/Lend';

function App() {
  return (
    <AppProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path='/' element={<Home />} />
          <Route path='/borrow' element={<Borrow />} />
          <Route path='/lend' element={<Lend />} />
          <Route path='*' element={<Navigate to='/' replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster />
    </AppProvider>
  );
}

export default App;
