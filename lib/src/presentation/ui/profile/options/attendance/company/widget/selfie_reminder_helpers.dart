import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/data.dart';

import '../../../../../../../core/core.dart';
import '../../../../../../../localization/localization.dart';
import '../../../../../../components/components.dart';
import '../../../../../../resources/resources.dart';

String _formatTime(DateTime? dateTime, String timezone) {
  if (dateTime == null) return '--:--';
  return dateTime.convertUtcToZone(timezone, 'hh:mm a');
}

String _getReminderSourceText(BuildContext context, int? source) {
  if (source == 1) return context.localizations.scheduled;
  if (source == 2) return context.localizations.manual;
  return context.localizations.unknown;
}

void showSelfieRemindersBottomSheet(BuildContext context, List<SelfieReminder> reminders) {
  final theme = Theme.of(context);
  final commonRepo = RepositoryProvider.of<CommonRepository>(context);
  final timezone = commonRepo.getCompanyTimeZone();

  showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (context) {
      final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
      
      return Padding(
        padding: EdgeInsets.only(bottom: bottomInset),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.xLarge),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                context.localizations.allSelfieRemindersCount(reminders.length),
                style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
              ),
              const Gap(Spacing.large),
              ListView.separated(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: reminders.length,
                separatorBuilder: (context, index) => const CommonDivider(paddingSize: Spacing.small),
                itemBuilder: (context, index) {
                  final reminder = reminders[index];
                  final sentTime = _formatTime(reminder.sentAt, timezone);
                  final uploadedTime = _formatTime(reminder.selfieUploadedAt, timezone);
                  final sourceText = _getReminderSourceText(context, reminder.source);
                  
                  return ListTile(
                    contentPadding: EdgeInsets.zero,
                    onTap: () {
                      Navigator.pop(context);
                      _showSelfieReminderDetailDialog(context, reminder, index + 1, timezone);
                    },
                    leading: Container(
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: Colors.orange.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(Spacing.small),
                      ),
                      child: Text(
                        '${index + 1}',
                        style: theme.textTheme.titleMedium?.copyWith(
                          color: Colors.orange.shade800,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                    title: Text(
                      context.localizations.reminderNumber(index + 1),
                      style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
                    ),
                    subtitle: Text(
                      '$sourceText • $sentTime - $uploadedTime',
                      style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                    ),
                    trailing: SvgImageFromAsset.square(
                      SvgIcons.icnGallery,
                      color: Colors.orange.shade800,
                      size: 20,
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      );
    },
  );
}

void _showSelfieReminderDetailDialog(BuildContext context, SelfieReminder reminder, int index, String timezone) {
  final theme = Theme.of(context);
  final sentTime = _formatTime(reminder.sentAt, timezone);
  final uploadedTime = _formatTime(reminder.selfieUploadedAt, timezone);
  final sourceText = _getReminderSourceText(context, reminder.source);
  final imageUrl = reminder.selfieImageUrl;

  showDialog(
    context: context,
    builder: (context) {
      return Dialog(
        insetPadding: const EdgeInsets.all(Spacing.normal),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Spacing.normal)),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.all(Spacing.normal),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(
                              context.localizations.reminderNumber(index),
                              style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                            ),
                            const Gap(Spacing.small),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                              decoration: BoxDecoration(
                                color: Colors.orange.withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(4),
                              ),
                              child: Text(
                                sourceText,
                                style: theme.textTheme.labelSmall?.copyWith(
                                  color: Colors.orange.shade800,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const Gap(Spacing.small),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  context.localizations.reminderSentStatus,
                                  style: theme.textTheme.labelSmall?.copyWith(
                                    color: theme.colorScheme.onSurfaceVariant,
                                    fontSize: 10,
                                  ),
                                ),
                                Text(
                                  sentTime,
                                  style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
                                ),
                              ],
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  context.localizations.uploadedStatus,
                                  style: theme.textTheme.labelSmall?.copyWith(
                                    color: theme.colorScheme.onSurfaceVariant,
                                    fontSize: 10,
                                  ),
                                ),
                                Text(
                                  uploadedTime,
                                  style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const Gap(Spacing.normal),
                  IconButton(
                    onPressed: () => Navigator.pop(context),
                    icon: Container(
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: theme.colorScheme.surfaceContainerHighest,
                      ),
                      child: const Icon(Icons.close, size: 20),
                    ),
                  ),
                ],
              ),
            ),
            if (imageUrl != null)
              ClipRRect(
                borderRadius: const BorderRadius.vertical(bottom: Radius.circular(Spacing.normal)),
                child: NetworkImageBuilder(
                  imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$imageUrl',
                  fit: BoxFit.cover,
                  width: double.infinity,
                  height: 400,
                  placeholderBuilder: (context) => const SizedBox(
                    height: 400,
                    child: Center(child: CircularProgressIndicator()),
                  ),
                ),
              ),
          ],
        ),
      );
    },
  );
}
