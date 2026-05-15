import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_details/logic/leave_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../../data/repository/common_repository.dart';

class LeaveDetailsScreen extends StatelessWidget {
  const LeaveDetailsScreen({super.key, required this.leaveId});

  final String leaveId;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => LeaveDetailsBloc(
        leaveRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..add(GetLeaveDetails(leaveId: leaveId)),
      child: _LeaveDetailsScreen(leaveId: leaveId),
    );
  }
}

class _LeaveDetailsScreen extends StatelessWidget {
  const _LeaveDetailsScreen({required this.leaveId});

  final String leaveId;

  String formattedDate(String date, String timezone) {
    if (date.isEmpty) return '';
    final parsed = DateTime.tryParse(date);
    if (parsed == null) return '';
    return DateFormat('MMMM d, yyyy').format(parsed.toCompanyTimeZone(timezone));
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final localizations = context.localizations;
    final textTheme = context.textTheme;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();

    return Scaffold(
      appBar: CustomAppBar(title: localizations.leaveRequest),
      body: BlocBuilder<LeaveDetailsBloc, LeaveDetailsState>(
        builder: (context, state) {
          final data = state.leaveDetails;
          if (state.loading) {
            return const SizedBox.shrink();
          }
          if (data == null) {
            return SafeArea(
              child: EmptyStateView<LeaveDetailsBloc>(
                loadingWidget: const LoadingIndicator(),
                onRetry: () => context.read<LeaveDetailsBloc>().add(GetLeaveDetails(leaveId: leaveId)),
                placeholder: SafeArea(
                  minimum: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.noInstructionText,
                    description: localizations.addInstructionText,
                  ),
                ),
              ),
            );
          }

          final filePathList = (data.document ?? data.documents)?.map((e) => e.fileUrl).toList() ?? [];
          final leaveDates = data.leaveDate ?? [];
          final startDate = leaveDates.isNotEmpty ? leaveDates.first.date : '';
          final endDate = leaveDates.isNotEmpty ? leaveDates.last.date : '';
          final start = formattedDate(startDate ?? '', timezone);
          final end = formattedDate(endDate ?? '', timezone);
          final totalDays = data.totalDays;
          final formattedDays = totalDays == totalDays?.roundToDouble()
              ? totalDays?.toInt().toString()
              : totalDays.toString();

          return Padding(
            padding: PaddingValue.normal,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: Spacing.small,
              children: [
                Text(localizations.leaveDetails, style: textTheme.titleMedium),
                CommonCard(
                  padding: PaddingValue.normal,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        spacing: Spacing.medium,
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          CircleAvatar(
                            radius: 16,
                            child: SvgImageFromAsset.square(
                              SvgIcons.icnCalendar,
                              size: 18,
                              color: colorScheme.onPrimary,
                            ),
                          ),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        (start == end) ? start : '$start - $end',
                                        style: textTheme.titleMedium?.copyWith(fontSize: 14),
                                      ),
                                    ),
                                    if (start == end && (data.leaveDate?.isNotEmpty ?? false)) ...[
                                      const Gap(Spacing.small),
                                      Builder(
                                        builder: (context) {
                                          final durationType = data.leaveDate!.first.durationType;
                                          final leaveOption = LeaveOptions.values.firstWhere(
                                            (e) => e.value == durationType,
                                            orElse: () => LeaveOptions.fullDay,
                                          );
                                          return Text(
                                            '(${leaveOption.getLocalizedValue()})',
                                            style: textTheme.labelMedium?.copyWith(
                                              color: context.colorScheme.onSurfaceVariant,
                                            ),
                                          );
                                        },
                                      ),
                                    ],
                                  ],
                                ),

                                Text(
                                  '$formattedDays ${AppLocalizations.of(context).daysOf} ${data.leaveType?.getLocalizedValue()}',
                                  style: textTheme.labelMedium,
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      if (start != end) ...[
                        const Gap(Spacing.normal),
                        Text(localizations.listOfDates, style: context.textTheme.titleMedium),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: (data.leaveDate ?? []).map((leaveDate) {
                            final parsedDate = DateTime.tryParse(leaveDate.date ?? '');
                            final dateFormatted = parsedDate != null
                                ? parsedDate.convertUtcToZone(timezone, 'd MMMM,y') // e.g., 15 July 2025
                                : '-';

                            final leaveOption = LeaveOptions.values.firstWhere(
                              (e) => e.value == leaveDate.durationType,
                              orElse: () => LeaveOptions.fullDay,
                            );

                            return Padding(
                              padding: const EdgeInsets.only(top: Spacing.xSmall),
                              child: Text(
                                '$dateFormatted (${leaveOption.getLocalizedValue()})',
                                style: textTheme.titleSmall,
                              ),
                            );
                          }).toList(),
                        ),
                      ],
                    ],
                  ),
                ),

                const Gap(Spacing.xSmall),
                buildDetailsSection(context, data, filePathList),
                const Gap(Spacing.xSmall),
                Text(localizations.activity, style: context.textTheme.titleMedium),
                TimelineTile(
                  isLast: false,
                  status: data.status ?? LeaveRequestStatus.pending,
                  approverName: data.approvedBy?.name,
                  desc: (data.rejectionReason ?? '').isNotEmpty ? data.rejectionReason : '',
                  rejectionReason: data.rejectionReason,
                  approvedAt: data.approvedAt ?? '',
                  color: data.status == LeaveRequestStatus.rejected ? colorScheme.error : null,
                ),
                TimelineTile(
                  title: localizations.leaveRequestRaised,
                  isLast: true,
                  desc: DateFormat(
                    'yyyy-MM-dd, hh:mm a',
                  ).format((data.createdAt ?? DateTime.now()).toCompanyTimeZone(timezone)),
                  status: data.status ?? LeaveRequestStatus.pending,
                  approverName: data.approvedBy?.name,
                  rejectionReason: data.rejectionReason,
                  approvedAt: data.approvedAt ?? '',
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget buildDetailsSection(BuildContext context, LeaveResponseData data, List<dynamic> filePathList) {
    final textTheme = context.textTheme;
    final localizations = context.localizations;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _labelWithValue(localizations.reason, data.reason, textTheme),
        if (filePathList.isNotEmpty) ...[
          Text(localizations.uploadedDocuments, style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
          const Gap(Spacing.xMedium),
          BuildFileGrid(
            onDocumentTap: (filePath) => context.push('${context.currentPath}/document-view', extra: filePath),
            onRemoveFile: (_) {},
            selectImageList: filePathList,
            showUploadFileButton: false,
            showRemoveImageButton: false,
            onAddMoreDocuments: () {},
          ),
        ],
      ],
    );
  }

  Widget _labelWithValue(String label, String? value, TextTheme textTheme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
        Text(value ?? ''),
        const Gap(Spacing.small),
      ],
    );
  }
}

class TimelineTile extends StatelessWidget {
  final String? title;
  final String? desc;
  final bool isLast;
  final LeaveRequestStatus status;
  final String? approverName;
  final String? approvedAt;
  final String? rejectionReason;
  final Color? color;

  const TimelineTile({
    super.key,
    this.title,
    this.desc,
    this.isLast = false,
    required this.status,
    this.approverName,
    this.approvedAt,
    this.rejectionReason,
    this.color,
  });

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    late String displayText;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();

    switch (status) {
      case LeaveRequestStatus.approved:
        displayText = !approvedAt.isNullOrEmpty && !approverName.isNullOrEmpty
            ? '${localizations.approvedBy(approverName!.capitalize)} on ${DateFormat('yyyy-MM-dd, hh:mm a').format((DateTime.parse(approvedAt ?? '')).toCompanyTimeZone(timezone))}'
            : localizations.approved.capitalize;

        break;
      case LeaveRequestStatus.rejected:
        displayText = localizations.leaveRequestRejected;

        break;
      case LeaveRequestStatus.pending:
        displayText = localizations.pending;
        break;
      case LeaveRequestStatus.cancelled:
        displayText = localizations.leaveRequestCancelled;
        break;
      case LeaveRequestStatus.all:
        // TODO: Handle this case.
        throw UnimplementedError();
    }
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              height: 38,
              width: 38,
              decoration: BoxDecoration(color: context.colorScheme.primary.applyOpacity(0.4), shape: BoxShape.circle),
              child: Center(
                child: Container(
                  height: 17,
                  width: 17,
                  decoration: BoxDecoration(color: context.colorScheme.surfaceContainerHighest, shape: BoxShape.circle),
                  child: Center(
                    child: Container(
                      height: 8,
                      width: 8,
                      decoration: BoxDecoration(color: context.colorScheme.primary, shape: BoxShape.circle),
                    ),
                  ),
                ),
              ),
            ),
            const Gap(Spacing.small),
            if (!isLast) Container(height: 40, width: 2, color: context.colorScheme.primary),
          ],
        ),
        const Gap(Spacing.medium),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.only(top: Spacing.xMedium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title ?? displayText, style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                const Gap(Spacing.xSmall),
                Text(
                  desc ?? '',
                  style: context.textTheme.bodySmall?.copyWith(color: color ?? context.colorScheme.onSurface),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
