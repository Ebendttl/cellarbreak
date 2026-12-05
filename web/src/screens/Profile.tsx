import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { GNOWEB_URL, HUB, LEVELS } from '../config';
import { qeval, qrender, ugnotBalance } from '../chain/rpc';
import { useSolves } from '../chain/hooks';
import { titleFor } from '../ui/titles';
import { DarkCellar, short } from '../ui/Shell';
import { Barkeep } from '../ui/Barkeep';

export function Profile() {
  const { addr = '' } = useParams();
  const valid = /^g1[02-9ac-hj-np-z]{38}$/.test(addr);
  const solves = useSolves(valid ? addr : null);
  const rank = useQuery({ queryKey: ['rank', addr], enabled: valid, queryFn: () => qeval<number>(HUB, `Rank("${addr}")`) });
  const balance = useQuery({ queryKey: ['bal', addr], enabled: valid, queryFn: () => ugnotBalance(addr) });
  // The shelf shows the exact seals the hub renders on chain.
  const seals = useQuery({
    queryKey: ['seals', addr],
    enabled: valid,
    queryFn: async () => {
      const md = await qrender(HUB, `player/${addr}`);
      return [...md.matchAll(/!\[Seal of ([^\]]+)\]\((data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+)\)/g)].map(m => ({ title: m[1], uri: m[2] }));
    },
  });
  if (!valid) return <section className="screen"><h1>Unknown thief</h1><p className="lede">That isn't a gno.land address.</p></section>;
  const tapped = new Set(solves.data ?? []);
  return (
    <section className="screen profile" aria-labelledby="profile-h">
      <h1 id="profile-h">Trophy shelf</h1>
      <p className="lede"><code>{addr}</code></p>
      <DarkCellar />
      <div className="profile-stats">
        <div><b>{rank.data ? `No. ${rank.data}` : 'Unranked'}</b><span>on the wanted board</span></div>
        <div><b>{tapped.size} of {LEVELS.length}</b><span>casks tapped</span></div>
        {titleFor(tapped.size) && <div><b>{titleFor(tapped.size)}</b><span>the Barkeep's name for them</span></div>}
        <div><b>{balance.data !== undefined ? (balance.data / 1e6).toFixed(2) : '…'}</b><span>GNOT on Onyx</span></div>
      </div>
      <div className="shelf">
        {seals.data?.length ? seals.data.map(s => (
          <figure key={s.title}><img src={s.uri} alt={`Wax seal of ${s.title}`} width={120} height={120} /><figcaption>{s.title}</figcaption></figure>
        )) : (
          <div className="empty-shelf"><Barkeep mood="neutral" size={72} /><p>An empty shelf. <Link to="/cellar">The cellar's that way.</Link></p></div>
        )}
      </div>
      <p className="dim">The same seals render on chain: <a href={`${GNOWEB_URL}/r/${HUB.split('/r/')[1]}:player/${addr}`} target="_blank" rel="noreferrer">view this shelf on gnoweb</a>. Short form: {short(addr)}.</p>
    </section>
  );
}
