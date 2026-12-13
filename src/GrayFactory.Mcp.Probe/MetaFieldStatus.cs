using System.Text.Json.Serialization;

namespace GrayFactory.Mcp.Probe;

/// <summary>Classification of one identifier field read from the request <c>_meta</c>.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<MetaFieldStatus>))]
public enum MetaFieldStatus
{
    /// <summary>The key is absent, or <c>_meta</c> itself is absent.</summary>
    [JsonStringEnumMemberName("missing")]
    Missing,

    /// <summary>The value is <c>null</c>, an empty string, or not a string.</summary>
    [JsonStringEnumMemberName("invalid")]
    Invalid,

    /// <summary>The value is a non-empty string.</summary>
    [JsonStringEnumMemberName("present")]
    Present,
}
