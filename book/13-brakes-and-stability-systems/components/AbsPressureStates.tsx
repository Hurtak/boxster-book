const states = [
  { name: 'Apply', inlet: true, outlet: false, result: 'Pressure rises' },
  { name: 'Hold', inlet: false, outlet: false, result: 'Pressure is held' },
  { name: 'Release', inlet: false, outlet: true, result: 'Pressure reduces' },
];
export function AbsPressureStates() {
  return (
    <div className="pressure-states">
      <p className="image-plate-title">ABS varies wheel-brake pressure</p>
      {states.map((s) => (
        <div className="pressure-state" key={s.name}>
          <p>
            <strong>{s.name}</strong> · {s.result}
          </p>
          <svg
            viewBox="0 0 320 210"
            role="img"
            aria-label={`${s.name}: inlet ${s.inlet ? 'open' : 'closed'}, outlet ${s.outlet ? 'open' : 'closed'}. ${s.result}.`}
          >
            <g fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M90 35V56" stroke="#2c7895" />
              <path d="M90 84V105" stroke="#2c7895" strokeWidth={s.inlet ? 3 : 2} strokeOpacity={s.inlet ? 1 : 0.3} />
              <path
                d="M135 127H185V132"
                stroke="#ad622d"
                strokeWidth={s.outlet ? 3 : 2.5}
                strokeOpacity={s.outlet ? 1 : 0.55}
              />
              <path
                d="M185 160V180"
                stroke="#ad622d"
                strokeWidth={s.outlet ? 3 : 2}
                strokeOpacity={s.outlet ? 1 : 0.3}
              />
              <circle cx="90" cy="70" r="14" fill="white" stroke={s.inlet ? '#176b53' : '#ad622d'} />
              <path d={s.inlet ? 'M90 60V80' : 'M80 70H100'} stroke={s.inlet ? '#176b53' : '#ad622d'} />
              <circle cx="185" cy="146" r="14" fill="white" stroke={s.outlet ? '#176b53' : '#ad622d'} />
              <path d={s.outlet ? 'M185 136V156' : 'M175 146H195'} stroke={s.outlet ? '#176b53' : '#ad622d'} />
              <rect x="45" y="105" width="90" height="44" fill="#c6d9ce" stroke="#176b53" />
              {s.inlet && <path d="M90 88V100M85 95L90 100L95 95" stroke="#2c7895" />}
              {s.outlet && <path d="M185 164V180M180 175L185 180L190 175" stroke="#ad622d" />}
            </g>
            <g fill="#243e34" fontFamily="Arial,sans-serif" fontSize="15">
              <text x="90" y="24" textAnchor="middle">
                Pressure source
              </text>
              <text x="90" y="132" textAnchor="middle">
                Wheel brake
              </text>
              <text x="115" y="75">
                Inlet {s.inlet ? 'open' : 'closed'}
              </text>
              <text x="207" y="148">
                Outlet
              </text>
              <text x="207" y="167">
                {s.outlet ? 'open' : 'closed'}
              </text>
              {/* The inactive return pipe is faded; its label stays above 4.5:1 contrast. */}
              <text x="185" y="201" textAnchor="middle" fill={s.outlet ? '#243e34' : '#526b5d'}>
                Low-pressure return
              </text>
            </g>
          </svg>
        </div>
      ))}
    </div>
  );
}
