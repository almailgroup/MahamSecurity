import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_event.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'logic/sos_bloc.dart';
import 'logic/sos_state.dart';

class SosScreen extends StatelessWidget {
  const SosScreen({super.key});

  void _onStatusChanged(BuildContext context, SosState state) {
    if (state.fetchCurrentLocationStatus case ProgressStatusFailed<Object>(:final error)) {
      if (error is String) {
        showErrorMessage(context: context, content: error);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<SosBloc, SosState>(
      listenWhen: (previous, current) => previous.fetchCurrentLocationStatus != current.fetchCurrentLocationStatus,
      listener: _onStatusChanged,
      child: const _SosScreen(),
    );
  }
}

class _SosScreen extends StatefulWidget {
  const _SosScreen();

  @override
  State<_SosScreen> createState() => _SosScreenState();
}

class _SosScreenState extends State<_SosScreen> {
  late final TextEditingController _emergencyController;

  @override
  void initState() {
    super.initState();
    _emergencyController = TextEditingController();
  }

  @override
  void dispose() {
    _emergencyController.dispose();
    super.dispose();
  }

  void _onStatusChanged(BuildContext context, SosState state) {
    final l10n = context.localizations;
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: l10n.sosAlertDesc);
    } else if (state.status case ProgressStatusFailed()) {
      final error = (state.status as ProgressStatusFailed).error.toString();
      if (error == 'validation_note_required') {
        showErrorMessage(context: context, content: l10n.pleaseEnterEmergencyNote);
      } else if (error != 'Cancel SOS') {
        showErrorMessage(context: context, content: error);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return BlocListener<SosBloc, SosState>(
      listenWhen: (previous, current) => previous.status != current.status,
      listener: _onStatusChanged,
      child: Scaffold(
        appBar: CustomAppBar(
          title: l10n.emergency,
          action: [
            FloatingTooltip(
              message: l10n.sosAlertHistoryTitle,
              child: Padding(
                padding: const EdgeInsetsDirectional.only(start: Spacing.small, end: Spacing.xSmall),
                child: IconButton(
                  padding: EdgeInsets.zero,
                  visualDensity: VisualDensity.compact,
                  tooltip: l10n.sosAlertHistoryTitle,
                  onPressed: () => context.push('${context.currentPath}/alert-history'),
                  icon: Icon(Icons.history_rounded, size: 24, color: context.colorScheme.onPrimaryContainer),
                ),
              ),
            ),
            FloatingTooltip(
              message: l10n.sosInfoDesc,
              child: Padding(
                padding: const EdgeInsets.only(right: Spacing.large, left: Spacing.large),
                child: SvgIcon(SvgIcons.icnInfo, color: context.colorScheme.onPrimaryContainer),
              ),
            ),
          ],
        ),
        body: SingleChildScrollView(
          padding: PaddingValue.large,
          child: BlocSelector<SosBloc, SosState, ({bool isSos, bool isNotesMandatory})>(
            selector: (state) => (isSos: state.isSos, isNotesMandatory: state.sosCountInWindow > 1),
            builder: (context, data) {
              final isSos = data.isSos;
              final isNotesMandatory = data.isNotesMandatory;
              return Column(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  if (isSos) ...[
                    InkWell(
                      onTap: () => context.read<SosBloc>().add(StopSos()),
                      child: LottieBuilder.asset(
                        LottieFiles.sos,
                        fit: BoxFit.contain,
                        repeat: true,
                        height: 300,
                        alignment: Alignment.center,
                        width: context.width,
                      ),
                    ),
                    const Gap(Spacing.large),
                    Text(l10n.notePleaseTapOnSosButtonToCancelEmergencyAlert),
                    const Gap(Spacing.xxxLarge),
                  ] else ...[
                    const Gap(Spacing.xxxLarge + Spacing.medium),
                    InkWell(
                      onTap: () {
                        if (isNotesMandatory && _emergencyController.text.trim().isEmpty) {
                          showErrorMessage(context: context, content: l10n.pleaseEnterEmergencyNote);
                        } else {
                          context.read<SosBloc>().add(StartSos());
                        }
                      },
                      child: Container(
                        alignment: Alignment.center,
                        decoration: BoxDecoration(shape: BoxShape.circle, color: context.colorScheme.error),
                        height: 200,
                        width: 200,
                        child: Text(
                          l10n.sosLabel,
                          style: context.textTheme.displayLarge?.copyWith(
                            fontSize: 56,
                            color: context.colorScheme.onPrimary,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ),
                    const Gap(Spacing.xxxLarge),
                  ],
                  InputFieldDecoration(
                    labelText: l10n.emergencyNote,
                    child: BlocSelector<SosBloc, SosState, ExtraInput>(
                      selector: (state) => state.message,
                      builder: (context, message) {
                        return CommonTextField(
                          controller: _emergencyController,
                          hintText: l10n.pleaseEnterEmergencyNote,
                          onChanged: (value) => context.read<SosBloc>().add(OnMessageChange(value)),
                          errorText: message.getErrorMessage(context),
                          maxLines: 5,
                          textInputAction: TextInputAction.done,
                        );
                      },
                    ),
                  ),
                  const Gap(Spacing.xxxLarge),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
