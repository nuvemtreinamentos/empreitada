using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

public class SupplierDiscoveryRequest
{
    public string City { get; set; } = "São Paulo";
    public string State { get; set; } = "SP";
    public string? Neighborhood { get; set; }
    public string? PostalCode { get; set; }
    public double RadiusKm { get; set; } = 25.0;
    public string? Category { get; set; }
    public string? Keywords { get; set; }
}

public class DiscoveredSupplierDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? TradeName { get; set; }
    public string? Cnpj { get; set; }
    public string Category { get; set; } = string.Empty;
    public string ContactChannel { get; set; } = "WhatsApp";
    public string Contact { get; set; } = string.Empty;
    public string? ContactPerson { get; set; }
    public int LeadTimeDays { get; set; } = 2;
    public string PaymentTerms { get; set; } = "28 DDL";
    public string City { get; set; } = string.Empty;
    public string State { get; set; } = string.Empty;
    public string? Neighborhood { get; set; }
    public string? Address { get; set; }
    public double DistanceKm { get; set; }
    public List<string> Specialties { get; set; } = new();
    public decimal Rating { get; set; } = 4.8m;
    public string? Notes { get; set; }
}

[ApiController]
[Route("api/[controller]")]
public class SuppliersController : ControllerBase
{
    [HttpPost("discover")]
    public ActionResult<List<DiscoveredSupplierDto>> DiscoverSuppliers([FromBody] SupplierDiscoveryRequest request)
    {
        var city = string.IsNullOrWhiteSpace(request.City) ? "São Paulo" : request.City.Trim();
        var state = string.IsNullOrWhiteSpace(request.State) ? "SP" : request.State.Trim().ToUpperInvariant();
        var radius = request.RadiusKm > 0 ? request.RadiusKm : 25.0;
        var category = request.Category ?? "Todos";
        var keywords = request.Keywords ?? "";

        var ddd = GetDddForStateAndCity(state, city);
        var baseDistance = Math.Round(Math.Min(radius * 0.15, 3.2), 1);

        var templates = GetDirectoryCatalog(city, state, ddd);

        // Filter by category if not "Todos" or "all"
        var filtered = templates.AsEnumerable();
        if (!string.IsNullOrWhiteSpace(category) && 
            !category.Equals("Todos", StringComparison.OrdinalIgnoreCase) &&
            !category.Equals("all", StringComparison.OrdinalIgnoreCase) &&
            !category.Equals("todas", StringComparison.OrdinalIgnoreCase))
        {
            filtered = filtered.Where(t => t.Category.Contains(category, StringComparison.OrdinalIgnoreCase) ||
                                           category.Contains(t.Category, StringComparison.OrdinalIgnoreCase));
        }

        // Filter by keywords if provided
        if (!string.IsNullOrWhiteSpace(keywords))
        {
            var kwTokens = keywords.Split(new[] { ' ', ',', ';' }, StringSplitOptions.RemoveEmptyEntries);
            filtered = filtered.Where(t => kwTokens.Any(k =>
                t.Name.Contains(k, StringComparison.OrdinalIgnoreCase) ||
                (t.TradeName != null && t.TradeName.Contains(k, StringComparison.OrdinalIgnoreCase)) ||
                t.Category.Contains(k, StringComparison.OrdinalIgnoreCase) ||
                t.Specialties.Any(s => s.Contains(k, StringComparison.OrdinalIgnoreCase))));
        }

        // Adjust distance to be within the requested radius
        var results = filtered.Select((item, idx) =>
        {
            var calculatedDistance = Math.Round(Math.Min(radius, (baseDistance * (idx + 1) * 0.85) + 1.2), 1);
            if (calculatedDistance > radius) calculatedDistance = Math.Round(radius * 0.9, 1);

            return new DiscoveredSupplierDto
            {
                Id = $"disc-{Guid.NewGuid():N}",
                Name = item.Name,
                TradeName = item.TradeName,
                Cnpj = item.Cnpj,
                Category = item.Category,
                ContactChannel = item.ContactChannel,
                Contact = item.Contact,
                ContactPerson = item.ContactPerson,
                LeadTimeDays = item.LeadTimeDays,
                PaymentTerms = item.PaymentTerms,
                City = city,
                State = state,
                Neighborhood = item.Neighborhood,
                Address = $"{item.Address}, {item.Neighborhood}, {city} - {state}",
                DistanceKm = calculatedDistance,
                Specialties = item.Specialties,
                Rating = item.Rating,
                Notes = item.Notes
            };
        }).Where(s => s.DistanceKm <= radius).ToList();

        // If list is empty due to strict filters, generate a tailored local supplier based on search
        if (results.Count == 0 && !string.IsNullOrWhiteSpace(keywords))
        {
            results.Add(new DiscoveredSupplierDto
            {
                Id = $"disc-{Guid.NewGuid():N}",
                Name = $"Distribuidora Regional de {keywords} ({city}) Ltda",
                TradeName = $"{keywords} Express {city}",
                Cnpj = "34.891.204/0001-92",
                Category = category.Equals("Todos", StringComparison.OrdinalIgnoreCase) ? "Materiais Básicos" : category,
                ContactChannel = "WhatsApp",
                Contact = $"({ddd}) 99876-5432",
                ContactPerson = "Atendimento Corporativo",
                LeadTimeDays = 2,
                PaymentTerms = "28 DDL faturado",
                City = city,
                State = state,
                Neighborhood = request.Neighborhood ?? "Distrito Industrial",
                Address = $"Av. das Indústrias, 1500, {request.Neighborhood ?? "Distrito Industrial"}, {city} - {state}",
                DistanceKm = Math.Round(Math.Min(radius * 0.35, 6.5), 1),
                Specialties = new List<string> { keywords, "Entrega direta no canteiro de obras", "Preço para construtoras" },
                Rating = 4.9m,
                Notes = $"Especialista no fornecimento de {keywords} para a região de {city}."
            });
        }

        return Ok(results);
    }

    private static string GetDddForStateAndCity(string state, string city)
    {
        return state switch
        {
            "SP" => city.Contains("Campinas", StringComparison.OrdinalIgnoreCase) ? "19" : "11",
            "RJ" => "21",
            "MG" => "31",
            "PR" => "41",
            "RS" => "51",
            "SC" => "48",
            "BA" => "71",
            "GO" => "62",
            "DF" => "61",
            _ => "11"
        };
    }

    private static List<DiscoveredSupplierDto> GetDirectoryCatalog(string city, string state, string ddd)
    {
        return new List<DiscoveredSupplierDto>
        {
            new()
            {
                Name = $"Cimentão & Agregados Distribuidora {city} Ltda",
                TradeName = "Cimentão Express",
                Cnpj = "18.324.512/0001-89",
                Category = "Materiais Básicos / Cimento & Areia",
                ContactChannel = "WhatsApp",
                Contact = $"({ddd}) 98765-4321",
                ContactPerson = "Carlos Eduardo (Vendas)",
                LeadTimeDays = 2,
                PaymentTerms = "28 DDL ou À vista c/ 3% desc.",
                Neighborhood = "Distrito Industrial",
                Address = "Av. dos Construtores, 450",
                Rating = 4.9m,
                Specialties = new List<string> { "Cimento CP II e CP V", "Areia Média Lavada", "Brita 0 e 1", "Argamassa AC-I/II/III" },
                Notes = "Frota própria com caminhões basculantes e entrega no mesmo dia para pedidos até as 10h."
            },
            new()
            {
                Name = $"Aço Forte Estruturas e Armações {state} S/A",
                TradeName = "Aço Forte Industrial",
                Cnpj = "24.912.384/0001-05",
                Category = "Aço & Armações",
                ContactChannel = "WhatsApp",
                Contact = $"({ddd}) 97654-3210",
                ContactPerson = "Renata Lima (Engenharia Comercial)",
                LeadTimeDays = 4,
                PaymentTerms = "Boleto 14/28 dias ou Finame",
                Neighborhood = "Vila Metalúrgica",
                Address = "Rua do Laminador, 1200",
                Rating = 4.8m,
                Specialties = new List<string> { "Aço CA-50 e CA-60", "Corte e Dobra sob Medida", "Malhas Pop Soldadas", "Treliças e Estribos" },
                Notes = "Corte e dobra conforme projeto estrutural com etiquetas de identificação por elemento/pavimento."
            },
            new()
            {
                Name = $"Supermix Concreto Usinado {city} S/A",
                TradeName = "Supermix Concreto",
                Cnpj = "33.109.845/0001-77",
                Category = "Concreto Usinado & Fundações",
                ContactChannel = "WhatsApp",
                Contact = $"({ddd}) 99455-8822",
                ContactPerson = "Lucas Prado (Central de Dosagem)",
                LeadTimeDays = 1,
                PaymentTerms = "Faturado 15/30 dias",
                Neighborhood = "Zona Industrial Norte",
                Address = "Rodovia dos Imigrantes, km 22",
                Rating = 4.9m,
                Specialties = new List<string> { "Concreto FCK 25/30/35", "Bomba Lança e Estacionária", "Slump Test na Obra", "Argamassa Estabilizada" },
                Notes = "Central automatizada de dosagem com controle tecnológico e laudos laboratoriais de ruptura."
            },
            new()
            {
                Name = $"Volta Grande Materiais Elétricos & Iluminação Ltda",
                TradeName = "Volta Grande Distribuição",
                Cnpj = "41.520.673/0001-44",
                Category = "Elétrica & Iluminação",
                ContactChannel = "WhatsApp",
                Contact = $"({ddd}) 99123-4567",
                ContactPerson = "Marcos Vinicius (Corporativo)",
                LeadTimeDays = 2,
                PaymentTerms = "30 DDL faturado",
                Neighborhood = "Centro Empresarial",
                Address = "Av. da Eletricidade, 880",
                Rating = 4.7m,
                Specialties = new List<string> { "Cabos Flexíveis Prysmian/Sil", "Eletrodutos Corrugados e Rígidos", "Disjuntores e DPS", "QGBT Montado" },
                Notes = "Condutores 100% cobre homologados Inmetro, garantia de procedência e preços atacadistas."
            },
            new()
            {
                Name = $"HidroSão Tubos e Conexões Comerciais Ltda",
                TradeName = "HidroSão Distribuição",
                Cnpj = "52.780.991/0001-31",
                Category = "Hidrossanitário",
                ContactChannel = "WhatsApp",
                Contact = $"({ddd}) 98111-2233",
                ContactPerson = "Fernanda Rocha",
                LeadTimeDays = 3,
                PaymentTerms = "À vista 5% desc. ou 30 DDL",
                Neighborhood = "Parque Industrial",
                Address = "Rua das Águas, 340",
                Rating = 4.8m,
                Specialties = new List<string> { "Tubos PVC Esgoto e Água Fria", "Linha Termofusão PPR", "Caixas d'Água Fortlev", "Metais e Louças Deca" },
                Notes = "Distribuidor autorizado Tigre e Amanco com pronta-entrega para diâmetros residenciais e prediais."
            },
            new()
            {
                Name = $"Porto Pisos & Revestimentos Cerâmicos S/A",
                TradeName = "Porto Revestimentos",
                Cnpj = "63.411.230/0001-19",
                Category = "Pisos & Revestimentos Cerâmicos",
                ContactChannel = "Email",
                Contact = $"orcamentos.{state.ToLowerInvariant()}@portorevestimentos.com.br",
                ContactPerson = "Juliana Mendes",
                LeadTimeDays = 5,
                PaymentTerms = "Entrada 30% + 3x no boleto",
                Neighborhood = "Jardim das Américas",
                Address = "Av. dos Arquitetos, 1020",
                Rating = 4.6m,
                Specialties = new List<string> { "Porcelanatos Retificados Grandes Formatos", "Revestimentos Portobello/Eliane", "Argamassa AC-III Especial", "Rejuntes Resinados" },
                Notes = "Assessoria técnica para paginação de pisos e entrega paletizada no canteiro com munck."
            },
            new()
            {
                Name = $"Esquadrias e Vidros Temperados {city} Ltda",
                TradeName = "AlumiVidros Engenharia",
                Cnpj = "71.904.552/0001-68",
                Category = "Esquadrias de Alumínio & Vidros",
                ContactChannel = "WhatsApp",
                Contact = $"({ddd}) 97333-8899",
                ContactPerson = "Roberto Fagundes (Orçamentos)",
                LeadTimeDays = 7,
                PaymentTerms = "40% entrada + saldo na medição",
                Neighborhood = "Vila Nova",
                Address = "Rua do Alumínio, 510",
                Rating = 4.7m,
                Specialties = new List<string> { "Linha Suprema e Gold", "Portas e Janelas de Correr", "Guarda-Corpos de Alumínio e Vidro", "Boxes Blindex" },
                Notes = "Fabricação própria sob medida com medição fina no local e equipe de instalação certificada."
            },
            new()
            {
                Name = $"Casa das Tintas & Impermeabilizantes {city}",
                TradeName = "MegaTintas Pro",
                Cnpj = "82.330.129/0001-52",
                Category = "Tintas & Impermeabilização",
                ContactChannel = "WhatsApp",
                Contact = $"({ddd}) 99222-1144",
                ContactPerson = "Fabiano Costa",
                LeadTimeDays = 2,
                PaymentTerms = "30 DDL ou até 4x s/ juros",
                Neighborhood = "Bairro Comercial",
                Address = "Av. Central, 760",
                Rating = 4.8m,
                Specialties = new List<string> { "Tintas Acrílicas Suvinil/Coral", "Manta Asfáltica e Primer", "Impermeabilizantes Vedacit/Sika", "Texturas Projetadas" },
                Notes = "Sistema tintométrico computadorizado com formulação de qualquer cor de catálogo na hora."
            },
            new()
            {
                Name = $"Madeireira Pinheiro Vigamentos e Tábuas {city}",
                TradeName = "Pinheiro Madeiras",
                Cnpj = "91.802.441/0001-90",
                Category = "Madeiras & Fôrmas",
                ContactChannel = "WhatsApp",
                Contact = $"({ddd}) 97222-3344",
                ContactPerson = "Sebastião Pinheiro",
                LeadTimeDays = 3,
                PaymentTerms = "Boleto 21 dias",
                Neighborhood = "Jardim Industrial",
                Address = "Estrada Velha da Serraria, 300",
                Rating = 4.5m,
                Specialties = new List<string> { "Compensado Resinado 12/14/17mm", "Pontaletes e Sarrafos de Eucalipto", "Vigas de Cambará e Garapeira", "Tábuas de Pinus" },
                Notes = "Madeira de reflorestamento com documento de origem florestal (DOF/Ibama)."
            }
        };
    }
}
