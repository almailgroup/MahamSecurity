import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/sos_history_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/sos/alert_history/alert_details/alert_details_map_preview.dart';
import 'package:security_saas/src/presentation/ui/sos/alert_history/alert_details/alert_details_sections.dart';
import 'package:security_saas/src/presentation/ui/sos/alert_history/alert_details/logic/alert_details_cubit.dart';
import 'package:security_saas/src/presentation/ui/sos/alert_history/alert_details/logic/alert_details_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../../logic/user_profile.dart';

class AlertDetailsView extends StatelessWidget {
  const AlertDetailsView({super.key, required this.sosAlertId});

  /// SOS history document id (`_id`); details are loaded via [GuardRepository.getSosDetails].
  final String sosAlertId;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AlertDetailsCubit(
        guardRepository: RepositoryProvider.of<GuardRepository>(context),
        localStorageService: DependencyHelper.instance<LocalStorageService>(),
        loadingHandler: LoadingDialogHandler(context: context),
        sosAlertId: sosAlertId,
      ),
      child: const _AlertDetailsBody(),
    );
  }
}

class _AlertDetailsBody extends StatelessWidget {
  const _AlertDetailsBody();

  Future<void> _openMapsUrl(BuildContext context, double lat, double lng) async {
    final encoded = Uri.encodeComponent('$lat,$lng');
    final uri = Uri.parse('https://www.google.com/maps/search/?api=1&query=$encoded');
    try {
      if (await canLaunchUrl(uri)) {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
      }
    } catch (_) {
      if (!context.mounted) return;
      ScaffoldMessenger.maybeOf(
        context,
      )?.showSnackBar(SnackBar(content: Text(context.localizations.unknownErrorDescription)));
    }
  }

  static String _locationDisplayText(SosHistoryResponse alert) {
    if (alert.address != null && !(alert.address?.fullAddress).isNullOrEmpty) {
      return alert.address!.fullAddress!.trim();
    }
    final loc = alert.location;
    if (loc != null && loc.coordinates.length >= 2) {
      final a = loc.coordinates.first.toStringAsFixed(5);
      final b = loc.coordinates.last.toStringAsFixed(5);
      return '$a, $b';
    }
    return '';
  }

  static (double, double)? _mapCoords(SosHistoryResponse alert) {
    final loc = alert.location;
    if (loc == null || loc.coordinates.length < 2) return null;
    return (loc.coordinates.first, loc.coordinates.last);
  }

  Future<void> _openReplyDialog(BuildContext scaffoldContext) async {
    final l10n = scaffoldContext.localizations;
    final controller = TextEditingController();

    await showDialog<void>(
      context: scaffoldContext,
      barrierDismissible: false,
      builder: (context) {
        return CustomAlertDialog(
          title: 'Response SOS Alert',
          descriptionWidget: Column(
            children: [
              const Gap(Spacing.medium),
              CommonTextField(
                controller: controller,
                hintText: l10n.sosAlertDetailsReplyHint,
                keyboardType: TextInputType.multiline,
                maxLines: 4,
              ),
            ],
          ),
          action: Row(
            spacing: Spacing.small,
            children: [
              Flexible(
                child: ElevatedButton(
                  onPressed: () => scaffoldContext.pop(),
                  style: ElevatedButtonSecondaryStyle(context),
                  child: Text(l10n.cancel),
                ),
              ),
              Flexible(
                child: ElevatedButton(
                  onPressed: () {
                    final text = controller.text.trim();
                    if (text.isEmpty) return;
                    scaffoldContext.pop();
                    scaffoldContext.read<AlertDetailsCubit>().submitReply(text);
                  },
                  style: ElevatedButtonPrimaryStyle(context),
                  child: Text(l10n.submit),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.sosList.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.sosAlertDetailsTitle),
        body: const AccessDeniedView(),
      );
    }

    return BlocConsumer<AlertDetailsCubit, AlertDetailsState>(
      listenWhen: (prev, curr) => prev.successMessage != curr.successMessage || prev.errorMessage != curr.errorMessage,
      listener: (context, state) {
        if (state.successMessage != null) {
          showSuccessMessage(context: context, content: l10n.sosAlertDetailsReplySubmitted);
        }
        if (state.errorMessage != null) {
          showErrorMessage(context: context, content: state.errorMessage!);
        }
      },
      builder: (context, state) {
        final alert = state.alert;

        if (state.isInitializing) {
          return Scaffold(
            appBar: CustomAppBar(title: l10n.sosAlertDetailsTitle),
            body: const SafeArea(
              child: Center(child: CircularProgressIndicator()),
            ),
          );
        }

        if (alert == null) {
          return Scaffold(
            appBar: CustomAppBar(title: l10n.sosAlertDetailsTitle),
            body: SafeArea(
              child: Center(
                child: Padding(
                  padding: PaddingValue.large,
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: l10n.sosAlertDetailsLoadErrorTitle,
                    description: l10n.sosAlertDetailsLoadErrorDescription,
                  ),
                ),
              ),
            ),
          );
        }

        final commonRepo = RepositoryProvider.of<CommonRepository>(context);
        final timezone = commonRepo.getCompanyTimeZone();
        final lang = commonRepo.getLanguageCode() ?? 'en';

        final messageBody = (alert.message != null && alert.message!.trim().isNotEmpty)
            ? alert.message!.trim()
            : l10n.emergency;

        final sentAtSource = alert.alertTime ?? alert.createdAt;
        String? timingLine;
        if (sentAtSource != null) {
          timingLine = DateFormat('MMM dd, yyyy \u2022 hh:mm a', lang).format(sentAtSource.toCompanyTimeZone(timezone));
        }

        final coords = _mapCoords(alert);
        final locationText = _locationDisplayText(alert).trim();

        final colorScheme = context.colorScheme;
        final textTheme = context.textTheme;
        final responses = alert.responses ?? [];

        final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
        UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

        final canReply = userType==UserType.company && (alert.id != null && alert.id!.trim().isNotEmpty);

        return Scaffold(
          appBar: CustomAppBar(
            title: l10n.sosAlertDetailsTitle,
            action: canReply
                ? [
                    TextButton(
                      onPressed: () => _openReplyDialog(context),
                      child: Text(l10n.reply, style: textTheme.titleSmall?.copyWith(color: colorScheme.onPrimaryContainer)),
                    ),
                  ]
                : const [],
          ),
          body: SafeArea(
            child: ListView(
              padding: PaddingValue.normal,
              children: [
                CommonCard(
                  padding: const EdgeInsetsDirectional.only(
                    start: Spacing.medium,
                    end: Spacing.medium,
                    top: Spacing.medium,
                    bottom: Spacing.medium,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      DefaultTextStyle(
                        style:
                            textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600, height: 1.4) ??
                            const TextStyle(fontWeight: FontWeight.w600),
                        child: ReadMoreText(
                          messageBody,
                          trimMode: TrimMode.line,
                          trimLines: 3,
                          trimCollapsedText: l10n.readMore,
                          trimExpandedText: l10n.readLess,
                          lessStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                          moreStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                        ),
                      ),
                      const Gap(Spacing.medium),
                      if (timingLine != null)
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(Icons.access_time_rounded, size: 18, color: colorScheme.onPrimaryContainer),
                            const Gap(Spacing.xSmall),
                            Expanded(
                              child: Text(
                                timingLine,
                                style: textTheme.bodyMedium?.copyWith(
                                  color: colorScheme.onPrimaryContainer,
                                  height: 1.35,
                                ),
                              ),
                            ),
                          ],
                        ),
                      const Gap(Spacing.small),
                      if (locationText.isNotEmpty)
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            SvgIcon(SvgIcons.icnLocation, size: 18, color: colorScheme.onPrimaryContainer),
                            const Gap(Spacing.xSmall),
                            Expanded(
                              child: Text(
                                locationText,
                                style: textTheme.bodyMedium?.copyWith(
                                  color: colorScheme.onPrimaryContainer,
                                  height: 1.35,
                                ),
                              ),
                            ),
                          ],
                        ),
                      if (coords != null) ...[
                        if (locationText.isNotEmpty) const Gap(Spacing.medium),
                        AlertDetailsMapPreview(latitude: coords.$1, longitude: coords.$2),
                        const Gap(Spacing.medium),
                        Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: TextButton.icon(
                            onPressed: () => _openMapsUrl(context, coords.$1, coords.$2),
                            icon:  Icon(Icons.map_outlined, size: 20,color: colorScheme.onPrimaryContainer,),
                            label: Text(l10n.sosAlertDetailsOpenInMaps,style: TextStyle(color: colorScheme.onPrimaryContainer),),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const Gap(Spacing.large),
                Text(
                  l10n.alertInitiator.toUpperCase(),
                  style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600, letterSpacing: 0.2),
                ),
                const Gap(Spacing.small),
                CommonCard(
                  padding: const EdgeInsetsDirectional.only(
                    start: Spacing.medium,
                    end: Spacing.medium,
                    top: Spacing.medium,
                    bottom: Spacing.medium,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [AlertDetailsSenderHeader(sender: alert.sender)],
                  ),
                ),
                const Gap(Spacing.large),
                Text(
                  '${l10n.responses.toUpperCase()} (${responses.length})',
                  style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600, letterSpacing: 0.2),
                ),
                const Gap(Spacing.small),
                CommonCard(
                  padding: const EdgeInsetsDirectional.only(
                    start: Spacing.medium,
                    end: Spacing.medium,
                    top: Spacing.medium,
                    bottom: Spacing.medium,
                  ),
                  child: responses.isEmpty
                      ? Padding(
                          padding: const EdgeInsets.only(top: Spacing.xSmall),
                          child: Text(
                            l10n.sosAlertDetailsNoResponsesHint,
                            style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurfaceVariant, height: 1.35),
                          ),
                        )
                      : Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            for (final response in responses) ...[
                              AlertDetailsResponseTile(response: response, timezone: timezone, lang: lang),
                            ],
                          ],
                        ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
