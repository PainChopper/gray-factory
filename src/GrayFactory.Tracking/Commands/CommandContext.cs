namespace GrayFactory.Tracking;

/// <summary>What a command needs besides its transaction.</summary>
/// <param name="TimeProvider">The clock for change times and the local time zone of ticket file names.</param>
/// <param name="RuntimeRoot">Full path of the runtime directory that ticket paths are relative to.</param>
internal sealed record CommandContext(TimeProvider TimeProvider, string RuntimeRoot);
