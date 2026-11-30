import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/feedback_cubit.dart';
import 'logic/feedback_state.dart';

class FeedbackScreen extends StatelessWidget {
  const FeedbackScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => FeedbackCubit(
        commonRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _FeedbackViewListener(child: _FeedbackView()),
    );
  }
}

class _FeedbackViewListener extends StatelessWidget {
  const _FeedbackViewListener({required this.child});

  final Widget child;

  Future<void> _onStatusChanged(BuildContext context, FeedbackState state) async {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: context.localizations.feedbackSuccess);
      if (context.mounted && context.canPop()) {
        context.pop();
      }
    } else if (state.status case ProgressStatusFailed<Object>()) {
      showErrorMessage(context: context, content: context.localizations.feedbackError);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<FeedbackCubit, FeedbackState>(
      listenWhen: (previous, current) => previous.status != current.status,
      listener: _onStatusChanged,
      child: child,
    );
  }
}

class _FeedbackView extends StatefulWidget {
  const _FeedbackView();

  @override
  State<_FeedbackView> createState() => _FeedbackViewState();
}

class _FeedbackViewState extends State<_FeedbackView> {
  late final TextEditingController _descriptionController;

  @override
  void initState() {
    super.initState();
    _descriptionController = TextEditingController();
  }

  @override
  void dispose() {
    _descriptionController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final isLight = context.colorScheme.brightness == Brightness.light;

    // Define colors according to the screenshot requirements
    final Color unselectedBg = isLight ? const Color(0xFFD3D3D3) : const Color(0xFF3D3D3D);
    final Color selectedBorderColor = isLight ? Colors.black : Colors.white;
    final Color selectedTextColor = isLight ? Colors.black : Colors.white;
    final Color unselectedTextColor = isLight ? Colors.black87 : Colors.white70;
    final Color unselectedSubTextColor = isLight ? Colors.black54 : Colors.white54;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.giveFeedback),
      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            top: false,
            minimum: const EdgeInsets.all(Spacing.large),
            sliver: SliverToBoxAdapter(
              child: Center(
                child: ConstrainedBox(
                  constraints: LayoutConstraints.forms,
                  child: BlocBuilder<FeedbackCubit, FeedbackState>(
                    builder: (context, state) {
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            localizations.feedbackSubtitle,
                            style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurfaceVariant),
                          ),
                          const Gap(Spacing.large),

                          // Topic Section
                          InputFieldLabel(localizations.topic, isRequired: true),
                          const Gap(Spacing.small),
                          Wrap(
                            spacing: Spacing.small,
                            runSpacing: Spacing.small,
                            children: FeedbackTopic.values.map((topic) {
                              final isSelected = state.selectedTopic == topic;
                              return GestureDetector(
                                onTap: () => context.read<FeedbackCubit>().selectTopic(topic),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: Spacing.normal,
                                    vertical: Spacing.small,
                                  ),
                                  decoration: isSelected
                                      ? BoxDecoration(
                                          color: Colors.transparent,
                                          borderRadius: ShapeBorderRadius.small,
                                          border: Border.all(color: selectedBorderColor, width: 1.2),
                                        )
                                      : BoxDecoration(color: unselectedBg, borderRadius: ShapeBorderRadius.small),
                                  child: Text(
                                    topic.getLocalizedValue(),
                                    style: context.textTheme.bodyMedium?.copyWith(
                                      color: isSelected ? selectedTextColor : unselectedTextColor,
                                      fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                                    ),
                                  ),
                                ),
                              );
                            }).toList(),
                          ),
                          const Gap(Spacing.large),

                          // Rating Section
                          InputFieldLabel(localizations.rating, isRequired: true),
                          const Gap(Spacing.small),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: FeedbackRating.values.map((rating) {
                              final isSelected = state.selectedRating == rating;
                              return Expanded(
                                child: GestureDetector(
                                  onTap: () => context.read<FeedbackCubit>().selectRating(rating),
                                  child: Container(
                                    margin: const EdgeInsets.symmetric(horizontal: 4),
                                    padding: const EdgeInsets.symmetric(vertical: Spacing.medium),
                                    decoration: isSelected
                                        ? BoxDecoration(
                                            color: Colors.transparent,
                                            borderRadius: ShapeBorderRadius.small,
                                            border: Border.all(color: selectedBorderColor, width: 1.2),
                                          )
                                        : BoxDecoration(color: unselectedBg, borderRadius: ShapeBorderRadius.small),
                                    child: Column(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Text(rating.emoji, style: const TextStyle(fontSize: 24)),
                                        const Gap(Spacing.xSmall),
                                        Text(
                                          rating.getLocalizedValue(),
                                          style: context.textTheme.bodySmall?.copyWith(
                                            fontSize: 9,
                                            fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                                            color: isSelected ? selectedTextColor : unselectedSubTextColor,
                                          ),
                                          textAlign: TextAlign.center,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              );
                            }).toList(),
                          ),
                          const Gap(Spacing.large),

                          // Description Section
                          CommonTextField(
                            controller: _descriptionController,
                            hintText: localizations.writeFeedbackPlaceholder,
                            inputFieldLabel: localizations.description,
                            maxLength: 300,
                            maxLines: 5,
                            onChanged: (value) => context.read<FeedbackCubit>().updateDescription(value),
                          ),
                          const Gap(Spacing.xLarge),

                          // Submit Button
                          ElevatedButton(
                            style: ElevatedButtonPrimaryStyle(context),
                            onPressed: state.isValid ? () => context.read<FeedbackCubit>().submitFeedback() : null,
                            child: Text(localizations.submitFeedback),
                          ),
                        ],
                      );
                    },
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
