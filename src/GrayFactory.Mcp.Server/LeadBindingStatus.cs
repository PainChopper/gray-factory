using System.Text.Json.Serialization;

namespace GrayFactory.Mcp.Server;

/// <summary>Outcome of <c>bind_lead</c> for the session hash of the current process.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<LeadBindingStatus>))]
public enum LeadBindingStatus
{
    /// <summary>The hash was not bound; it is now bound to the given lead.</summary>
    [JsonStringEnumMemberName("bound")]
    Bound,

    /// <summary>The hash was already bound to the same lead; the record was left as is.</summary>
    [JsonStringEnumMemberName("unchanged")]
    Unchanged,

    /// <summary>The hash is bound to another lead; the record was not overwritten.</summary>
    [JsonStringEnumMemberName("conflict")]
    Conflict,
}
