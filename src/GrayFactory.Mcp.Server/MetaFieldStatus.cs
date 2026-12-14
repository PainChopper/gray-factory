using System.Text.Json.Serialization;

namespace GrayFactory.Mcp.Server;

/// <summary>Classification of an identifier field.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<MetaFieldStatus>))]
public enum MetaFieldStatus
{
    /// <summary>The value is absent.</summary>
    [JsonStringEnumMemberName("missing")]
    Missing,

    /// <summary>The value is an empty string.</summary>
    [JsonStringEnumMemberName("invalid")]
    Invalid,

    /// <summary>The value is a non-empty string.</summary>
    [JsonStringEnumMemberName("present")]
    Present,
}
