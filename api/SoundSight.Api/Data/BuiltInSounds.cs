namespace SoundSight.Api.Data;

/// <summary>Seed rows for the built-in sounds. Ids match web/src/sounds.ts.</summary>
public static class BuiltInSounds
{
    public static readonly SoundClass[] All =
    [
        new() { Id = "smoke_alarm", Name = "Smoke or fire alarm", Icon = "🔥", ModelLabels = "Smoke detector, smoke alarm|Fire alarm|Alarm|Buzzer|Siren|Civil defense siren" },
        new() { Id = "doorbell", Name = "Doorbell", Icon = "🔔", ModelLabels = "Doorbell|Ding-dong|Chime|Ding|Bell" },
        new() { Id = "knock", Name = "Knock on the door", Icon = "✊", ModelLabels = "Knock|Door|Tap" },
        new() { Id = "phone", Name = "Phone ringing", Icon = "📞", ModelLabels = "Telephone bell ringing|Ringtone|Telephone" },
        new() { Id = "whistle", Name = "Whistle", Icon = "📣", ModelLabels = "Whistle|Whistling|Air horn, truck horn" },
        new() { Id = "timer", Name = "Timer or appliance beep", Icon = "⏲️", ModelLabels = "Beep, bleep|Alarm clock|Microwave oven" },
        new() { Id = "baby", Name = "Baby crying", Icon = "👶", ModelLabels = "Baby cry, infant cry|Crying, sobbing" },
        new() { Id = "dog", Name = "Dog barking", Icon = "🐕", ModelLabels = "Bark|Dog|Bow-wow|Yip|Howl" },
    ];
}
