import './Preloader.css';
import car from './car.gif';

export function Preloader({ inline = false }) {
  return (
    <div className={inline ? 'preloader preloader-inline' : 'preloader'} role="status" aria-label="Loading">
      <img src={car} alt="Loading..." />
    </div>
  );
}

export default Preloader;
