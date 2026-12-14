import { useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { getRegions, saveRegion, TournamentRegion } from "../../services/api";
import axios from "axios";

function RegionForm({ region }: {region?: TournamentRegion}) {
  const [name, setName] = useState(region?.name ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const client = useQueryClient();
  return <form className="flex flex-wrap gap-2" onSubmit={async event => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await saveRegion(name.trim(), region?.id);
      await client.invalidateQueries("regions");
      if (!region) setName("");
    } catch (e) {
      setError((axios.isAxiosError(e) && e.response?.data?.message) || "Не удалось сохранить регион");
    } finally { setSaving(false); }
  }}>
    <input className="input-field max-w-sm" aria-label={region?.name || "Новый регион"} required maxLength={255} value={name} onChange={event => setName(event.target.value)} />
    <button className="btn-primary" disabled={saving || !name.trim() || name.trim() === region?.name}>{region ? "Сохранить" : "Добавить"}</button>
    {error && <span role="alert">{error}</span>}
  </form>;
}

export default function AdminRegions() {
  const {data, isLoading, isError} = useQuery("regions", getRegions);
  return <section className="space-y-4">
    <h1 className="text-2xl font-bold">Регионы турниров</h1>
    {isLoading && <p>Загрузка регионов…</p>}
    {isError && <p role="alert">Не удалось загрузить регионы</p>}
    {data?.map(region => <RegionForm key={region.id} region={region} />)}
    <h2 className="font-semibold">Новый регион</h2>
    <RegionForm />
  </section>;
}
