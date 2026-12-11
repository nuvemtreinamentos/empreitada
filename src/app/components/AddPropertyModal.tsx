// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import React, { useState } from 'react';
import { X, Home } from 'lucide-react';
import { WorkerHousingProperty, HousingType } from '../types/housing';

interface AddPropertyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddProperty: (property: WorkerHousingProperty) => void;
  projectId: string;
  defaultCity?: string;
  defaultState?: string;
}

export const AddPropertyModal: React.FC<AddPropertyModalProps> = ({
  isOpen,
  onClose,
  onAddProperty,
  projectId,
  defaultCity = 'Campinas',
  defaultState = 'SP'
}) => {
  const [title, setTitle] = useState('');
  const [propertyType, setPropertyType] = useState<HousingType>('house');
  const [address, setAddress] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState(defaultCity);
  const [state, setState] = useState(defaultState);
  const [distanceKm, setDistanceKm] = useState(2.0);
  const [monthlyRent, setMonthlyRent] = useState(2000);
  const [condoFee, setCondoFee] = useState(0);
  const [iptuMonthly, setIptuMonthly] = useState(100);
  const [maxWorkersCapacity, setMaxWorkersCapacity] = useState(6);
  const [bedrooms, setBedrooms] = useState(3);
  const [bathrooms, setBathrooms] = useState(2);
  const [parkingSpaces, setParkingSpaces] = useState(2);
  const [isFurnished, setIsFurnished] = useState(false);
  const [hasAppliances, setHasAppliances] = useState(false);
  const [hasLaundry, setHasLaundry] = useState(true);
  const [utilitiesIncluded, setUtilitiesIncluded] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [listingUrl, setListingUrl] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [description, setDescription] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !address.trim() || monthlyRent <= 0 || maxWorkersCapacity <= 0) {
      alert('Por favor, preencha o título, endereço, valor do aluguel e capacidade de leitos.');
      return;
    }

    const totalMonthlyCost = Number(monthlyRent) + Number(condoFee || 0) + Number(iptuMonthly || 0);
    const walkingMinutes = Math.round(Number(distanceKm) * 12);
    const drivingMinutes = Math.max(2, Math.round(Number(distanceKm) * 2.5));

    const newProperty: WorkerHousingProperty = {
      id: `prop-${projectId}-${Date.now()}`,
      title: title.trim(),
      propertyType,
      address: address.trim(),
      neighborhood: neighborhood.trim() || 'Bairro Central',
      city: city.trim(),
      state: state.trim(),
      distanceKm: Number(distanceKm) || 1.0,
      walkingMinutes,
      drivingMinutes,
      monthlyRent: Number(monthlyRent),
      condoFee: Number(condoFee) || 0,
      iptuMonthly: Number(iptuMonthly) || 0,
      totalMonthlyCost,
      maxWorkersCapacity: Number(maxWorkersCapacity) || 4,
      allocatedWorkersCount: 0,
      bedrooms: Number(bedrooms) || 2,
      bathrooms: Number(bathrooms) || 1,
      parkingSpaces: Number(parkingSpaces) || 1,
      isFurnished,
      hasAppliances,
      hasLaundry,
      utilitiesIncluded,
      photos: photoUrl.trim()
        ? [photoUrl.trim()]
        : ['https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=800&q=80'],
      contactName: contactName.trim() || 'Proprietário Direto',
      contactPhone: contactPhone.replace(/\D/g, '') || '5511999999999',
      portalSource: 'manual',
      listingUrl: listingUrl.trim() || undefined,
      description: description.trim() || 'Imóvel cadastrado para alojamento da equipe de obra.',
      status: 'available',
      allocatedWorkerIds: []
    };

    onAddProperty(newProperty);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 px-6 py-4 flex items-center justify-between border-b border-slate-800 text-white">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-amber-500/20 text-amber-400 rounded-lg">
              <Home className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black">Cadastrar Imóvel / Alojamento</h2>
              <p className="text-xs text-slate-400">Adicione uma casa ou alojamento real encontrado para a equipe</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Título do Imóvel / Descrição Breve *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Casa Térrea com Quintal e Garagem para Van"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Tipo de Imóvel *
              </label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as HousingType)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              >
                <option value="house">Casa Térrea</option>
                <option value="two_story">Sobrado</option>
                <option value="lodging">Alojamento / República</option>
                <option value="apartment">Apartamento</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Distância da Obra (km) *
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={distanceKm}
                onChange={(e) => setDistanceKm(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Endereço Completo *
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Rua, Número"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Bairro
              </label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="Bairro"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Cidade / UF
              </label>
              <div className="flex space-x-1">
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-2/3 px-2 py-2 rounded-lg border border-slate-300 font-semibold"
                />
                <input
                  type="text"
                  value={state}
                  maxLength={2}
                  onChange={(e) => setState(e.target.value)}
                  className="w-1/3 px-2 py-2 rounded-lg border border-slate-300 font-semibold uppercase"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Aluguel Mensal (R$) *
              </label>
              <input
                type="number"
                required
                min="100"
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Condomínio (R$)
              </label>
              <input
                type="number"
                min="0"
                value={condoFee}
                onChange={(e) => setCondoFee(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                IPTU Mensal (R$)
              </label>
              <input
                type="number"
                min="0"
                value={iptuMonthly}
                onChange={(e) => setIptuMonthly(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Capacidade de Leitos *
              </label>
              <input
                type="number"
                required
                min="1"
                value={maxWorkersCapacity}
                onChange={(e) => setMaxWorkersCapacity(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-black text-amber-700 focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Quartos</label>
              <input
                type="number"
                min="1"
                value={bedrooms}
                onChange={(e) => setBedrooms(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Banheiros</label>
              <input
                type="number"
                min="1"
                value={bathrooms}
                onChange={(e) => setBathrooms(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Vagas Garagem</label>
              <input
                type="number"
                min="0"
                value={parkingSpaces}
                onChange={(e) => setParkingSpaces(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
              />
            </div>
          </div>

          {/* Comodidades */}
          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex items-center space-x-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isFurnished}
                onChange={(e) => setIsFurnished(e.target.checked)}
                className="rounded text-amber-500 focus:ring-amber-400"
              />
              <span className="font-semibold text-slate-700">Mobiliado</span>
            </label>

            <label className="flex items-center space-x-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hasAppliances}
                onChange={(e) => setHasAppliances(e.target.checked)}
                className="rounded text-amber-500 focus:ring-amber-400"
              />
              <span className="font-semibold text-slate-700">Geladeira e Fogão</span>
            </label>

            <label className="flex items-center space-x-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hasLaundry}
                onChange={(e) => setHasLaundry(e.target.checked)}
                className="rounded text-amber-500 focus:ring-amber-400"
              />
              <span className="font-semibold text-slate-700">Lavanderia / Tanque</span>
            </label>

            <label className="flex items-center space-x-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={utilitiesIncluded}
                onChange={(e) => setUtilitiesIncluded(e.target.checked)}
                className="rounded text-amber-500 focus:ring-amber-400"
              />
              <span className="font-semibold text-slate-700">Água e Luz Inclusas</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Nome do Contato / Proprietário
              </label>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Ex: Carlos (Imobiliária)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                WhatsApp / Telefone *
              </label>
              <input
                type="text"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Ex: 19998123456"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Link do Anúncio (Opcional - ZAP, OLX, VivaReal, etc.)
            </label>
            <input
              type="url"
              value={listingUrl}
              onChange={(e) => setListingUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              URL da Foto Principal (Opcional)
            </label>
            <input
              type="url"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://images.unsplash.com/..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Observações / Descrição do Alojamento
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalhes adicionais sobre os quartos, beliches, refeitório..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />
          </div>

          {/* Footer Submit */}
          <div className="pt-3 border-t border-slate-200 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl shadow-md transition"
            >
              Cadastrar Imóvel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
