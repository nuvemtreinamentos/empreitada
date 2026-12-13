-- ====================================================================
-- BuildTrack Seed Data: "Residencial Casa Alvorada" (Campinas/SP)
-- Complete sample data with Brazilian construction standards (SINAPI/CUB)
-- ====================================================================

-- 1. Demo User Profile (Simulating Supabase Auth User)
INSERT INTO public.profiles (id, full_name, avatar_url, phone, locale)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'Eng. Thiago Alencar',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
    '+55 19 98765-4321',
    'pt-BR'
) ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;

-- 2. Organization (Tenant)
INSERT INTO public.organizations (id, name, slug, document_cnpj)
VALUES (
    '11111111-1111-1111-1111-111111111111',
    'Silva & Filhos Engenharia e Construções Ltda',
    'silva-filhos-eng',
    '12.345.678/0001-90'
) ON CONFLICT (id) DO NOTHING;

-- 3. Organization Membership
INSERT INTO public.organization_members (id, organization_id, user_id, role)
VALUES (
    '11111111-1111-1111-1111-111111111112',
    '11111111-1111-1111-1111-111111111111',
    '00000000-0000-0000-0000-000000000001',
    'owner'
) ON CONFLICT (organization_id, user_id) DO NOTHING;

-- 4. Master Baseline Price Lists (SINAPI & CUB/SP)
INSERT INTO public.baseline_price_lists (id, organization_id, name, index_type, region, reference_month, is_official, version)
VALUES 
(
    '33333333-3333-3333-3333-333333333331',
    NULL, -- Official public catalog
    'SINAPI - São Paulo (Não Desonerado)',
    'sinapi',
    'SP',
    '2026-10',
    true,
    '2026.10-ND'
),
(
    '33333333-3333-3333-3333-333333333332',
    NULL, -- Official public catalog
    'CUB/SP - SindusCon-SP (Padrão Normal R1-N)',
    'cub',
    'SP',
    '2026-10',
    true,
    '2026.10-R1N'
) ON CONFLICT (id) DO NOTHING;

-- 5. Master Baseline Price Items (SINAPI Compositions with Productivity & Waste Factors)
INSERT INTO public.baseline_price_items 
(id, price_list_id, code, description, category, unit, material_unit_cost, labor_unit_cost, equipment_unit_cost, labor_productivity_hours_per_unit, default_waste_factor)
VALUES
(
    '44444444-4444-4444-4444-444444444401',
    '33333333-3333-3333-3333-333333333331',
    'SINAPI-88262',
    'Alvenaria de vedação de blocos cerâmicos furados 9x19x19cm, espessura da parede 9cm, assentado com argamassa traço 1:2:8',
    'alvenaria',
    'm2',
    48.50,
    32.80,
    1.20,
    1.1500, -- 1.15 hours of mason per m2
    0.0800  -- 8% block breakage waste
),
(
    '44444444-4444-4444-4444-444444444402',
    '33333333-3333-3333-3333-333333333331',
    'SINAPI-103670',
    'Concretagem de vigas e pilares, fck=30 MPa, com uso de bomba, lançamento e adensamento',
    'estrutura',
    'm3',
    440.00,
    65.00,
    45.00,
    2.4000, -- 2.40 hours per m3
    0.0500  -- 5% concrete overage
),
(
    '44444444-4444-4444-4444-444444444403',
    '33333333-3333-3333-3333-333333333331',
    'SINAPI-92762',
    'Armação de pilar ou viga de estrutura convencional de concreto armado utilizando aço CA-50 de 10,0mm - montagem',
    'estrutura',
    'kg',
    7.90,
    2.40,
    0.10,
    0.0850, -- 0.085 hours per kg
    0.1000  -- 10% rebar offcut loss
),
(
    '44444444-4444-4444-4444-444444444404',
    '33333333-3333-3333-3333-333333333331',
    'SINAPI-92412',
    'Fabricação e montagem de fôrma de vigas com chapa de madeira compensada resinada, e=12mm, 3 reutilizações',
    'estrutura',
    'm2',
    58.20,
    41.50,
    2.30,
    1.3500,
    0.0700
),
(
    '44444444-4444-4444-4444-444444444405',
    '33333333-3333-3333-3333-333333333331',
    'SINAPI-92540',
    'Trama de madeira para telhados de até 2 águas para telha cerâmica ou de concreto, com ripamento e caibros',
    'cobertura',
    'm2',
    64.00,
    28.50,
    0.00,
    0.8000,
    0.0500
),
(
    '44444444-4444-4444-4444-444444444406',
    '33333333-3333-3333-3333-333333333331',
    'SINAPI-87530',
    'Emboço ou massa única em parede interna ou externa, com argamassa traço 1:2:8, espessura 20mm',
    'revestimento',
    'm2',
    18.50,
    26.00,
    1.50,
    0.9000,
    0.0600
),
(
    '44444444-4444-4444-4444-444444444407',
    '33333333-3333-3333-3333-333333333331',
    'SINAPI-88497',
    'Aplicação manual de pintura com tinta látex acrílica em paredes, duas demãos com lixamento',
    'pintura',
    'm2',
    9.80,
    15.40,
    0.00,
    0.4500,
    0.0400
) ON CONFLICT (id) DO NOTHING;

-- 6. Sample Project: "Residencial Casa Alvorada"
INSERT INTO public.projects 
(id, organization_id, name, description, address, city, state, status, start_date, target_completion_date, budget, currency, total_area_m2, cub_regional_code)
VALUES
(
    '22222222-2222-2222-2222-222222222222',
    '11111111-1111-1111-1111-111111111111',
    'Residencial Casa Alvorada',
    'Construção de residência unifamiliar térrea com 3 suítes, área gourmet e piscina.',
    'Rua das Palmeiras Imperiais, Lote 14 - Barão Geraldo',
    'Campinas',
    'SP',
    'in_progress',
    '2026-08-01',
    '2027-04-30',
    680000.00,
    'BRL',
    220.00,
    'R1-N'
) ON CONFLICT (id) DO NOTHING;

-- 7. Milestones for Casa Alvorada
INSERT INTO public.milestones
(id, project_id, name, description, sequence_order, weight_percentage, progress_percentage, status, target_start_date, target_end_date, actual_start_date, actual_end_date)
VALUES
(
    '55555555-5555-5555-5555-555555555501',
    '22222222-2222-2222-2222-222222222222',
    'Serviços Preliminares & Canteiro',
    'Limpeza de terreno, terraplenagem, contenções, ligação provisória de água/luz e barracão.',
    1,
    5.00,
    100.00,
    'completed',
    '2026-08-01',
    '2026-08-20',
    '2026-08-01',
    '2026-08-18'
),
(
    '55555555-5555-5555-5555-555555555502',
    '22222222-2222-2222-2222-222222222222',
    'Fundações & Baldrame',
    'Estacas broca 25cm perfuradas, blocos de coroamento e vigas baldrame impermeabilizadas.',
    2,
    15.00,
    100.00,
    'completed',
    '2026-08-21',
    '2026-09-25',
    '2026-08-20',
    '2026-09-24'
),
(
    '55555555-5555-5555-5555-555555555503',
    '22222222-2222-2222-2222-222222222222',
    'Estrutura & Alvenaria',
    'Montagem de armaduras, fôrmas, pilares, alvenaria de blocos cerâmicos e laje treliçada.',
    3,
    25.00,
    65.00,
    'in_progress',
    '2026-09-26',
    '2026-11-30',
    '2026-09-25',
    NULL
),
(
    '55555555-5555-5555-5555-555555555504',
    '22222222-2222-2222-2222-222222222222',
    'Cobertura & Telhado',
    'Estrutura de madeira tratada, telhas esmaltadas cinza grafite, rufos e calhas.',
    4,
    10.00,
    0.00,
    'pending',
    '2026-12-01',
    '2026-12-23',
    NULL,
    NULL
),
(
    '55555555-5555-5555-5555-555555555505',
    '22222222-2222-2222-2222-222222222222',
    'Instalações Hidráulicas & Elétricas',
    'Tubulações embutidas tigre, caixas de passagem, enfiação e quadros elétricos.',
    5,
    12.00,
    0.00,
    'pending',
    '2027-01-05',
    '2027-02-05',
    NULL,
    NULL
),
(
    '55555555-5555-5555-5555-555555555506',
    '22222222-2222-2222-2222-222222222222',
    'Revestimentos, Pisos & Azulejos',
    'Chapisco, reboco desempenado paulista, contrapiso e assentamento de porcelanatos.',
    6,
    18.00,
    0.00,
    'pending',
    '2027-02-06',
    '2027-03-20',
    NULL,
    NULL
),
(
    '55555555-5555-5555-5555-555555555507',
    '22222222-2222-2222-2222-222222222222',
    'Pintura, Louças, Metais & Entrega',
    'Pintura acrílica interna/externa, instalação de portas, pias, torneiras e habite-se.',
    7,
    15.00,
    0.00,
    'pending',
    '2027-03-21',
    '2027-04-30',
    NULL,
    NULL
) ON CONFLICT (id) DO NOTHING;

-- 8. Trades (Profissões da Construção Civil)
INSERT INTO public.trades (id, name, code, standard_hourly_rate)
VALUES
('66666666-6666-6666-6666-666666666601', 'Pedreiro de Alvenaria e Acabamento', 'PED', 32.00),
('66666666-6666-6666-6666-666666666602', 'Servente de Obras', 'SRV', 21.00),
('66666666-6666-6666-6666-666666666603', 'Carpinteiro de Fôrmas', 'CAR', 31.00),
('66666666-6666-6666-6666-666666666604', 'Armador de Ferro', 'ARM', 31.00),
('66666666-6666-6666-6666-666666666605', 'Eletricista Instalador', 'ELE', 35.00),
('66666666-6666-6666-6666-666666666606', 'Encanador / Instalador Hidráulico', 'ENC', 34.00)
ON CONFLICT (id) DO NOTHING;

-- 9. Crew Members (Operários Registrados)
INSERT INTO public.crew_members (id, organization_id, trade_id, full_name, document_cpf, phone, hourly_rate, active)
VALUES
('77777777-7777-7777-7777-777777777701', '11111111-1111-1111-1111-111111111111', '66666666-6666-6666-6666-666666666601', 'Raimundo Nonato da Silva', '123.456.789-01', '+55 19 99111-2233', 34.00, true),
('77777777-7777-7777-7777-777777777702', '11111111-1111-1111-1111-111111111111', '66666666-6666-6666-6666-666666666601', 'José Carlos Oliveira', '234.567.890-12', '+55 19 99222-3344', 32.00, true),
('77777777-7777-7777-7777-777777777703', '11111111-1111-1111-1111-111111111111', '66666666-6666-6666-6666-666666666602', 'Antônio Marcos Santos', '345.678.901-23', '+55 19 99333-4455', 22.00, true),
('77777777-7777-7777-7777-777777777704', '11111111-1111-1111-1111-111111111111', '66666666-6666-6666-6666-666666666602', 'Valdir Santana Dias', '456.789.012-34', '+55 19 99444-5566', 21.00, true),
('77777777-7777-7777-7777-777777777705', '11111111-1111-1111-1111-111111111111', '66666666-6666-6666-6666-666666666604', 'Sebastião Moreira Lima', '567.890.123-45', '+55 19 99555-6677', 31.00, true),
('77777777-7777-7777-7777-777777777706', '11111111-1111-1111-1111-111111111111', '66666666-6666-6666-6666-666666666603', 'Manoel Ferreira Costa', '678.901.234-56', '+55 19 99666-7788', 31.00, true)
ON CONFLICT (id) DO NOTHING;

-- 10. Suppliers Catalog
INSERT INTO public.suppliers (id, organization_id, name, document_cnpj, contact_name, email, phone, category, city, state, rating)
VALUES
('88888888-8888-8888-8888-888888888801', '11111111-1111-1111-1111-111111111111', 'Polimix Concreto Usinado', '01.234.567/0001-11', 'Roberto Vendas', 'vendas.campinas@polimix.com.br', '+55 19 3788-1000', 'concreto', 'Campinas', 'SP', 4.8),
('88888888-8888-8888-8888-888888888802', '11111111-1111-1111-1111-111111111111', 'Gerdau Comercial de Aço', '22.334.455/0001-22', 'Juliana Lima', 'comercial.sp@gerdau.com.br', '+55 19 3299-4000', 'aco', 'Sumaré', 'SP', 4.9),
('88888888-8888-8888-8888-888888888803', '11111111-1111-1111-1111-111111111111', 'Cerâmica Paulistana Indústria', '33.445.566/0001-33', 'Carlos Eduardo', 'vendas@ceramicapaulistana.com.br', '+55 19 3871-2200', 'alvenaria', 'Valinhos', 'SP', 4.7),
('88888888-8888-8888-8888-888888888804', '11111111-1111-1111-1111-111111111111', 'Madeireira Rio Claro', '44.556.677/0001-44', 'Fernando Madeiras', 'orcamentos@madrioclaro.com.br', '+55 19 3524-8800', 'madeira', 'Rio Claro', 'SP', 4.6)
ON CONFLICT (id) DO NOTHING;

-- 11. Bill of Materials (BOM Items linked to SINAPI items)
INSERT INTO public.bom_items 
(id, project_id, milestone_id, baseline_price_item_id, name, specification, category, unit, estimated_quantity, purchased_quantity, consumed_quantity, target_price_per_unit, required_date, status)
VALUES
(
    '99999999-9999-9999-9999-999999999901',
    '22222222-2222-2222-2222-222222222222',
    '55555555-5555-5555-5555-555555555503',
    '44444444-4444-4444-4444-444444444402',
    'Concreto Usinado fck=30 MPa Bombeável',
    'Slump 12+-2cm, brita 1, para pilares e vigas',
    'concreto',
    'm3',
    34.00,
    22.00,
    22.00,
    440.00,
    '2026-11-05',
    'ordered'
),
(
    '99999999-9999-9999-9999-999999999902',
    '22222222-2222-2222-2222-222222222222',
    '55555555-5555-5555-5555-555555555503',
    '44444444-4444-4444-4444-444444444403',
    'Barra de Aço CA-50 10,0mm (3/8")',
    'Barras de 12 metros, norma NBR 7480',
    'aco',
    'kg',
    1450.00,
    1450.00,
    980.00,
    7.90,
    '2026-10-15',
    'received'
),
(
    '99999999-9999-9999-9999-999999999903',
    '22222222-2222-2222-2222-222222222222',
    '55555555-5555-5555-5555-555555555503',
    '44444444-4444-4444-4444-444444444401',
    'Bloco Cerâmico Furado 9x19x19cm',
    'Rendimento 25 un/m2, alta resistência',
    'alvenaria',
    'un',
    4800.00,
    4800.00,
    3120.00,
    1.95,
    '2026-10-20',
    'received'
),
(
    '99999999-9999-9999-9999-999999999904',
    '22222222-2222-2222-2222-222222222222',
    '55555555-5555-5555-5555-555555555503',
    '44444444-4444-4444-4444-444444444404',
    'Chapa Compensado Resinado 12mm 1.10x2.20m',
    'Para formas de vigas e pilares',
    'madeira',
    'un',
    75.00,
    75.00,
    60.00,
    78.00,
    '2026-10-10',
    'received'
),
(
    '99999999-9999-9999-9999-999999999905',
    '22222222-2222-2222-2222-222222222222',
    '55555555-5555-5555-5555-555555555504',
    '44444444-4444-4444-4444-444444444405',
    'Telha Cerâmica Colonial Esmaltada Grafite',
    'Rendimento 16 un/m2',
    'cobertura',
    'un',
    3800.00,
    0.00,
    0.00,
    3.80,
    '2026-12-05',
    'needed'
) ON CONFLICT (id) DO NOTHING;

-- 12. Site Photo & AI Analysis
INSERT INTO public.site_photos (id, project_id, milestone_id, uploaded_by, storage_path, caption, taken_at, captured_latitude, captured_longitude)
VALUES
(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '22222222-2222-2222-2222-222222222222',
    '55555555-5555-5555-5555-555555555503',
    '00000000-0000-0000-0000-000000000001',
    'projects/22222222-2222-2222-2222-222222222222/photos/inspecao_armadura_pilares_20261125.jpg',
    'Conferência das fôrmas e armaduras dos pilares P101 a P106 antes da concretagem.',
    '2026-11-25 14:32:00+00',
    -22.819444,
    -47.065278
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.photo_analyses 
(id, site_photo_id, status, milestone_detected, estimated_progress_delta, overall_milestone_progress, detected_elements, detected_trades, safety_issues, quality_issues, recommendedActions, model_confidence, raw_llm_response, processed_at)
VALUES
(
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'completed',
    'Estrutura & Alvenaria',
    12.00,
    65.00,
    '[
        {"label": "rebar", "confidence": 0.94, "box": {"xmin": 120, "ymin": 240, "xmax": 350, "ymax": 780}, "attributes": {"element": "pilar_P102", "steel_gauge": "CA-50"}},
        {"label": "formwork", "confidence": 0.91, "box": {"xmin": 100, "ymin": 450, "xmax": 380, "ymax": 950}, "attributes": {"material": "compensado_resinado"}},
        {"label": "hard_hat", "confidence": 0.96, "box": {"xmin": 450, "ymin": 180, "xmax": 510, "ymax": 240}, "attributes": {"color": "white"}},
        {"label": "brickwork", "confidence": 0.88, "box": {"xmin": 550, "ymin": 300, "xmax": 920, "ymax": 850}, "attributes": {"unit": "bloco_ceramico"}}
    ]'::jsonb,
    '["Armador", "Carpinteiro", "Pedreiro"]'::jsonb,
    '["Operário trabalhando sobre andaime simples sem trava de segurança nas rodas.", "Uso correto de capacetes constatado."]'::jsonb,
    '["Espaçadores tipo pastilha ausentes na base do pilar P102; risco de recobrimento insuficiente da armadura.", "Alinhamento das fiadas de alvenaria em conformidade com o prumo."]'::jsonb,
    '["Instalar espaçadores plásticos para garantir recobrimento mínimo de 2,5 cm antes de fechar a fôrma.", "Travar as rodas do andaime móvel antes de continuar o trabalho em altura.", "Liberar pedido de concreto usinado para quinta-feira."]'::jsonb,
    0.95,
    '{"milestoneDetected": "Estrutura & Alvenaria", "estimatedProgressDelta": 12.0, "overallMilestoneProgress": 65.0}',
    '2026-11-25 14:33:15+00'
) ON CONFLICT (id) DO NOTHING;

-- 13. Negotiation Message Draft
INSERT INTO public.message_drafts
(id, project_id, supplier_id, channel, recipient, subject, content, status, approved_by, approved_at, sent_at, external_message_id)
VALUES
(
    'cccccccc-cccc-cccc-cccc-cccccccccccc',
    '22222222-2222-2222-2222-222222222222',
    '88888888-8888-8888-8888-888888888801',
    'whatsapp',
    '+55 19 3788-1000',
    NULL,
    '*BuildTrack - Solicitação de Pedido de Concreto*
Olá Roberto (Polimix),
Confirmamos o agendamento de concretagem para a obra *Residencial Casa Alvorada* em Campinas:
- *Item:* Concreto Usinado fck 30 MPa Bombeável (Slump 12+-2)
- *Volume:* 12 m³ (2 caminhões betoneira)
- *Data/Horário:* Quinta-feira (01/12) às 08h00 da manhã
- *Endereço:* Rua das Palmeiras Imperiais, Lote 14, Barão Geraldo
- *Valor acertado:* R$ 430,00/m³ faturado 28 dias.

Favor confirmar o agendamento da bomba lança.',
    'approved',
    '00000000-0000-0000-0000-000000000001',
    '2026-11-25 15:00:00+00',
    '2026-11-25 15:01:22+00',
    'wamid.HBgLMjIyMjIyMjI...'
) ON CONFLICT (id) DO NOTHING;
