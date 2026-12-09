import { shipArtwork } from "../shipArtwork";

export function LicensesCredits() {
  return (
    <div className="licenses-credits">
      <p>
        SipAhoy is an independent project, not affiliated with or endorsed by
        Royal Caribbean. Ship names and trademarks belong to their respective
        owners.
      </p>
      <h3>Software</h3>
      <p>
        SipAhoy’s original software and documentation use the MIT License. The
        MIT license does not cover third-party photos, trademarks, or source
        material.
      </p>
      <p>
        <a
          href={`${import.meta.env.BASE_URL}LICENSE.txt`}
          target="_blank"
          rel="noreferrer"
        >
          MIT License
        </a>
        {" · "}
        <a
          href={`${import.meta.env.BASE_URL}THIRD_PARTY_NOTICES.txt`}
          target="_blank"
          rel="noreferrer"
        >
          Third-party notices
        </a>
      </p>
      <h3>Ship photos</h3>
      {Object.keys(shipArtwork).length === 0 && (
        <p>No verified ship photos are bundled. Ships use the ship icon.</p>
      )}
      <p>
        Ship photos retain their individual licenses, including share-alike
        terms where listed. Backgrounds are AI-assisted illustrative
        destinations, not the original photo locations.
      </p>
      {Object.entries(shipArtwork).map(([ship, photo]) => (
        <section key={ship}>
          <h4>{ship}</h4>
          <p>
            Photo by {photo.creator}.{" "}
            <a href={photo.source} target="_blank" rel="noreferrer">
              {photo.sourceTitle}
            </a>
          </p>
          <p>
            Photo license:{" "}
            <a href={photo.licenseUrl} target="_blank" rel="noreferrer">
              {photo.license}
            </a>
          </p>
          <p>Setting: {photo.setting}</p>
          <p>Changes: {photo.changes}</p>
        </section>
      ))}
      <h3>Other artwork &amp; sources</h3>
      <p>
        The illustrated scenes and sailor characters were generated for SipAhoy.
        Community menu source links are preserved with the catalog. Third-party
        dependencies retain their individual licenses; see the notices for
        details.
      </p>
    </div>
  );
}
