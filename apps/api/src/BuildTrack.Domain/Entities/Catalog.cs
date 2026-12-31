namespace BuildTrack.Domain.Entities;

/// <summary>Registro da plataforma, sem dono: o catálogo é único para todos os usuários.</summary>
public abstract class CatalogEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class CatalogSinapiPrice : CatalogEntity
{
    public string ReferenceMonth { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Classification { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string SearchText { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public string PriceOrigin { get; set; } = string.Empty;
    public string PricesByUfJson { get; set; } = "{}";
}

public class CatalogProduct : CatalogEntity
{
    public string Description { get; set; } = string.Empty;
    public string SearchText { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public string? Category { get; set; }
    public string? SinapiCode { get; set; }
    public bool Active { get; set; } = true;
}

public class CatalogProposal : CatalogEntity
{
    public string Type { get; set; } = string.Empty;
    public string PayloadJson { get; set; } = "{}";
    public string? MaterialKey { get; set; }
    public string DedupeKey { get; set; } = string.Empty;
    public string Status { get; set; } = "pendente";
    public Guid? DecidedBy { get; set; }
}

/// <summary>Material de projeto já identificado como um produto existente.</summary>
public class CatalogMaterialLink : CatalogEntity
{
    public string MaterialKey { get; set; } = string.Empty;
    public Guid ProductId { get; set; }
}

public class CatalogPending : CatalogEntity
{
    public string Type { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? ContextJson { get; set; }
    public string DedupeKey { get; set; } = string.Empty;
}
