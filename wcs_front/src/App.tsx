import { useQuery, useMutation, gql } from '@apollo/client';
import './App.css';

const GET_WAREHOUSE_STATE = gql`
  query GetWarehouseState {
    warehouseState {
      status
      battery
      holdingPallet
      amrPosition { x y }
      targetPosition { x y }
      grid
    }
  }
`;

const REQUEST_MISSION = gql`
  mutation RequestRandomMission {
    requestRandomMission {
      status
    }
  }
`;

interface AmrIconProps {
  hasPallet: boolean;
}

const AmrIcon = ({ hasPallet }: AmrIconProps) => (
  <svg width="40" height="40" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="amr-svg">
    {/* Base */}
    <rect x="15" y="30" width="70" height="50" rx="8" fill="currentColor" />
    
    {/* Wheels */}
    <circle cx="30" cy="80" r="10" fill="#333" stroke="currentColor" strokeWidth="2"/>
    <circle cx="70" cy="80" r="10" fill="#333" stroke="currentColor" strokeWidth="2"/>
    
    {/* If carry a pallet */}
    {hasPallet && (
      <>
        <rect x="25" y="35" width="50" height="40" fill="#D2B48C" stroke="#8B4513" strokeWidth="2" rx="2" />
        <path d="M25 55 H75" stroke="#8B4513" strokeWidth="2" strokeLinecap="round"/>
        <path d="M50 35 V75" stroke="#8B4513" strokeWidth="2" strokeLinecap="round"/>
      </>
    )}

    {/* Head */}
    <rect x="35" y="10" width="30" height="20" rx="4" fill="currentColor" />
    <circle cx="45" cy="20" r="3" fill="white"/>
    <circle cx="55" cy="20" r="3" fill="white"/>
    
    {/* Design lines */}
    {!hasPallet && <path d="M25 55 H75" stroke="white" strokeWidth="2" strokeLinecap="round"/>}
  </svg>
);

const PalletIcon = () => (
  <svg width="35" height="35" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="pallet-svg">
    {/* Pallet */}
    <rect x="10" y="70" width="80" height="15" fill="#8B4513" rx="2"/>
    <rect x="15" y="85" width="10" height="10" fill="#8B4513" rx="1"/>
    <rect x="45" y="85" width="10" height="10" fill="#8B4513" rx="1"/>
    <rect x="75" y="85" width="10" height="10" fill="#8B4513" rx="1"/>
    {/* Parcel */}
    <rect x="20" y="25" width="60" height="45" fill="#D2B48C" stroke="#8B4513" strokeWidth="2"/>
    <path d="M20 40 H80" stroke="#8B4513" strokeWidth="2"/>
    <path d="M50 25 V70" stroke="#8B4513" strokeWidth="2"/>
    <circle cx="50" cy="47" r="5" fill="#8B4513" opacity="0.5"/>
  </svg>
);

function App() {
  const { data, loading, error } = useQuery(GET_WAREHOUSE_STATE, { 
    pollInterval: 200,
    notifyOnNetworkStatusChange: true, 
  });
  const [requestMission] = useMutation(REQUEST_MISSION);

  if (error && !data) {
    return <div className="error-screen">⚠️ Error: Cannot join WCS</div>;
  }

  const state = data?.warehouseState || {
    amrPosition: { x: 0, y: 0 },
    targetPosition: null,
    status: 'IDLE'
  };

  const isMoving = state.status === 'MOVING_TO_TARGET';

    const renderGrid = () => {
    const gridData = state.grid || Array(100).fill(0);
    
    return gridData.map((cellType: number, index: number) => {
      const x = index % 10;
      const y = Math.floor(index / 10);
      
      const isAmr = state.amrPosition.x === x && state.amrPosition.y === y;
      const isTarget = state.targetPosition?.x === x && state.targetPosition?.y === y;
      
      let cellClass = 'cell';
      if (cellType === 1) cellClass += ' cell-wall';
      if (cellType === 2) cellClass += ' cell-rack'; // Empty
      if (cellType === 3) cellClass += ' cell-rack-full'; // Full
      if (cellType === 4) cellClass += ' cell-charger';
      if (cellType === 5) cellClass += ' cell-output';

      if (isAmr) cellClass += ' has-amr';
      
      return (
          <div key={`${x}-${y}`} className={cellClass}>
            {/* Fixed (Palette on the rack) */}
            {cellType === 3 && !isAmr && <PalletIcon />}
            
            {/* Mobile (Robot) */}
            {isAmr && <AmrIcon hasPallet={state.holdingPallet} />}
            
            {/* Target */}
            {isTarget && !isAmr && <div className="target-marker">🎯</div>}
          </div>
      );
    });
  };

  return (
    <div className="dashboard">
      <header className="header">
        <div>
          <h1>WCS SUPERVISOR</h1>
          <p className="subtitle">Automatic Mobile Robot Control</p>
        </div>
        <div className={`status-pill ${state.status.toLowerCase()}`}>
          STATUS: {state.status}
        </div>
      </header>

      <main className="main-content">
        <div className="control-panel">
          <div className="info-card">
            <h3>AMR TELEMETRY</h3>
            <div className="telemetry-row">
              <span>Position X:</span> <strong>{state.amrPosition.x}</strong>
            </div>
            <div className="telemetry-row">
              <span>Position Y:</span> <strong>{state.amrPosition.y}</strong>
            </div>
            <div className="telemetry-row">
              <span>Battery:</span> <strong style={{color: state.battery < 20 ? '#e74c3c' : '#2ecc71'}}>
                {Math.round(state.battery)}%
              </strong>
            </div>
          </div>

          <div className="actions">
            <button 
              className="btn-mission"
              onClick={() => requestMission()}
              disabled={isMoving || loading}
            >
              {isMoving ? 'MISSION IN PROGRESS...' : 'SEARCH NEW PALLET'}
            </button>
            <p className="instruction-text">
              Click to assign a random retrieval mission from the WMS.
            </p>
          </div>
        </div>

        <div className="grid-wrapper">
          <div className="grid-container">
            {renderGrid()}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;