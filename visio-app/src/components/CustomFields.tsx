import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

/** Champs gérés par l'application : ils ne sont ni affichés ici ni utilisables comme nom de champ libre. */
const RESERVED = ['id', 'firstName', 'lastName', 'profession', 'submittedBy', 'filledAt', 'createdAt', 'updatedAt', '__v'];

const inputClass = 'w-full bg-slate-800/70 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400';

interface Props {
    values: Record<string, any>;
    onChange: (next: Record<string, any>) => void;
    /** Champs déjà présentés par le formulaire de spécialité. */
    schemaKeys?: string[];
}

/** US-14 à US-16 : couples nom / valeur ajoutés librement au dossier, modifiables et supprimables un par un. */
const CustomFields: React.FC<Props> = ({ values, onChange, schemaKeys = [] }) => {
    const [name, setName] = useState('');
    const [value, setValue] = useState('');
    const [error, setError] = useState('');

    const fields = Object.entries(values).filter(([key, v]) =>
        !RESERVED.includes(key) && !schemaKeys.includes(key) && !key.startsWith('_') && (v === null || typeof v !== 'object'));

    const add = () => {
        const key = name.trim();
        if (!key || !value.trim()) return setError('Renseignez un nom et une valeur.');
        if (RESERVED.includes(key) || key.startsWith('_')) return setError('Ce nom est réservé.');
        if (key in values || schemaKeys.includes(key)) return setError('Un champ porte déjà ce nom.');
        onChange({ ...values, [key]: value.trim() });
        setName(''); setValue(''); setError('');
    };

    const remove = (key: string) => {
        const { [key]: _removed, ...rest } = values;
        onChange(rest);
    };

    const onEnter = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') { e.preventDefault(); add(); }
    };

    return (
        <div className="border-t border-white/10 pt-4 space-y-3">
            <h3 className="text-xs font-semibold text-cyan-400 uppercase tracking-wider">Champs personnalisés</h3>
            {fields.map(([key, v]) => (
                <div key={key} className="flex items-end gap-2">
                    <label className="flex-1 text-sm text-slate-300">
                        <span className="block mb-1">{key}</span>
                        <input className={inputClass} value={String(v ?? '')} onChange={(e) => onChange({ ...values, [key]: e.target.value })} />
                    </label>
                    <button type="button" onClick={() => remove(key)} aria-label={`Supprimer le champ ${key}`} title="Supprimer ce champ"
                        className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>
            ))}
            <div className="flex flex-wrap gap-2">
                <input className={`${inputClass} flex-1 min-w-[8rem]`} placeholder="Nom du champ" aria-label="Nom du champ"
                    value={name} onChange={(e) => setName(e.target.value)} onKeyDown={onEnter} />
                <input className={`${inputClass} flex-1 min-w-[8rem]`} placeholder="Valeur" aria-label="Valeur du champ"
                    value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={onEnter} />
                <button type="button" onClick={add}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm cursor-pointer">
                    <Plus className="w-4 h-4" />Ajouter le champ
                </button>
            </div>
            {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
        </div>
    );
};

export default CustomFields;
