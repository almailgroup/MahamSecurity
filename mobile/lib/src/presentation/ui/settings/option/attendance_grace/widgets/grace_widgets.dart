import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/grace_config_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/logic/attendance_grace_settings_cubit.dart';

String graceErrorMessage(Object? error, AppLocalizations l10n) {
  if (error is InvalidResponseException) {
    final validationErrors = error.errors;
    if (validationErrors != null && validationErrors.isNotEmpty) {
      return validationErrors.values.map((value) => value.toString()).join('\n');
    }
    final message = error.message?.trim();
    if (message != null && message.isNotEmpty) return message;
  }
  if (error is RequestProcessingException) return error.message;
  return l10n.unknownErrorDescription;
}

class GraceSearchField extends StatefulWidget {
  const GraceSearchField({super.key, required this.hint, required this.onChanged});

  final String hint;
  final ValueChanged<String> onChanged;

  @override
  State<GraceSearchField> createState() => _GraceSearchFieldState();
}

class _GraceSearchFieldState extends State<GraceSearchField> {
  final _controller = TextEditingController();
  Timer? _debounce;

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return CommonTextField(
      controller: _controller,
      hintText: widget.hint,
      textInputAction: TextInputAction.search,
      prefixIcon: const Icon(Icons.search),
      onChanged: (value) {
        _debounce?.cancel();
        _debounce = Timer(const Duration(milliseconds: 300), () => widget.onChanged(value));
      },
    );
  }
}

class GraceStatusChip extends StatelessWidget {
  const GraceStatusChip({super.key, required this.label, this.highlighted = false});

  final String label;
  final bool highlighted;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final color = highlighted ? colorScheme.primary : colorScheme.onSurface.applyOpacity(0.7);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.xSmall),
      decoration: BoxDecoration(color: color.applyOpacity(0.12), borderRadius: ShapeBorderRadius.small),
      child: Text(
        label,
        style: context.textTheme.labelMedium?.copyWith(color: color, fontWeight: FontWeight.w600),
      ),
    );
  }
}

class GraceMetricTile extends StatelessWidget {
  const GraceMetricTile({
    super.key,
    required this.label,
    required this.minutes,
    required this.unit,
    required this.hint,
  });

  final String label;
  final int minutes;
  final String unit;
  final String hint;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return CommonCard(
      padding: const EdgeInsets.all(Spacing.medium),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: context.textTheme.labelMedium?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
                ),
                const Gap(Spacing.xSmall),
                Text.rich(
                  TextSpan(
                    text: '$minutes ',
                    style: context.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w700),
                    children: [
                      TextSpan(
                        text: unit,
                        style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
                      ),
                    ],
                  ),
                ),
                const Gap(Spacing.xSmall),
                Text(
                  hint,
                  style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
                ),
              ],
            ),
          ),
          const Gap(Spacing.small),
          Icon(Icons.schedule, color: colorScheme.primary),
        ],
      ),
    );
  }
}

class GraceActionButton extends StatelessWidget {
  const GraceActionButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.destructive = false,
  });

  final String label;
  final VoidCallback onPressed;
  final IconData? icon;
  final bool destructive;

  @override
  Widget build(BuildContext context) {
    final color = destructive ? context.colorScheme.error : context.colorScheme.primary;
    return OutlinedButton.icon(
      onPressed: onPressed,
      icon: Icon(icon ?? Icons.edit_outlined, size: 16),
      label: Text(label),
      style: OutlinedButton.styleFrom(
        foregroundColor: color,
        iconColor: color,
        backgroundColor: color.applyOpacity(0.08),
        visualDensity: VisualDensity.compact,
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.xSmall),
        side: BorderSide(color: color.applyOpacity(0.45)),
        shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
      ),
    );
  }
}

class GraceOverlapScroll extends StatelessWidget {
  const GraceOverlapScroll({super.key, required this.slivers});

  final List<Widget> slivers;

  @override
  Widget build(BuildContext context) {
    return CustomScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
      slivers: [
        SliverOverlapInjector(handle: NestedScrollView.sliverOverlapAbsorberHandleFor(context)),
        ...slivers,
      ],
    );
  }
}

class GracePagedBody extends StatelessWidget {
  const GracePagedBody({
    super.key,
    required this.header,
    required this.loading,
    required this.loadingMore,
    required this.error,
    required this.itemCount,
    required this.itemBuilder,
    required this.empty,
    required this.onRefresh,
    required this.onLoadMore,
    required this.onRetry,
  });

  final Widget header;
  final bool loading;
  final bool loadingMore;
  final Object? error;
  final int itemCount;
  final Widget Function(BuildContext context, int index) itemBuilder;
  final Widget empty;
  final Future<void> Function() onRefresh;
  final VoidCallback onLoadMore;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final listCount = itemCount == 0 ? 1 : itemCount + (loadingMore ? 1 : 0);
    return LoadMoreListener(
      onScrollToEnd: onLoadMore,
      child: RefreshIndicator(
        onRefresh: onRefresh,
        child: GraceOverlapScroll(
          slivers: [
            SliverToBoxAdapter(child: header),
            if (loading && itemCount == 0)
              const SliverFillRemaining(hasScrollBody: false, child: Center(child: LoadingIndicator()))
            else if (error != null && itemCount == 0)
              SliverFillRemaining(
                hasScrollBody: false,
                child: Padding(
                  padding: PaddingValue.large,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(graceErrorMessage(error, context.localizations), textAlign: TextAlign.center),
                      const Gap(Spacing.medium),
                      ElevatedButton(onPressed: onRetry, child: Text(context.localizations.retry)),
                    ],
                  ),
                ),
              )
            else
              SliverPadding(
                padding: EdgeInsets.fromLTRB(
                  Spacing.medium,
                  Spacing.small,
                  Spacing.medium,
                  Spacing.xLarge + MediaQuery.viewPaddingOf(context).bottom,
                ),
                sliver: SliverList.separated(
                  itemCount: listCount,
                  separatorBuilder: (_, _) => const Gap(Spacing.small),
                  itemBuilder: (context, index) {
                    if (itemCount == 0) return empty;
                    if (index >= itemCount) {
                      return const Padding(
                        padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                        child: Center(child: LoadingIndicator()),
                      );
                    }
                    return itemBuilder(context, index);
                  },
                ),
              ),
          ],
        ),
      ),
    );
  }
}

Future<bool> confirmGraceAction(
  BuildContext context, {
  required String title,
  required String content,
  required String confirmLabel,
  bool destructive = false,
}) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (dialogContext) => CommonAlertDialog(
      title: title,
      content: content,
      positiveButtonColor: destructive ? dialogContext.colorScheme.error : null,
      negativeButton: ModalButton(
        label: dialogContext.localizations.cancel,
        onPressed: () => Navigator.pop(dialogContext, false),
      ),
      positiveButton: ModalButton(label: confirmLabel, onPressed: () => Navigator.pop(dialogContext, true)),
    ),
  );
  return result ?? false;
}

class GraceTargetPicker extends StatefulWidget {
  const GraceTargetPicker({
    super.key,
    required this.scopeType,
    required this.selected,
    required this.label,
    required this.onSelected,
    this.hint,
  });

  final String scopeType;
  final GraceNamedOption? selected;
  final String label;
  final String? hint;
  final ValueChanged<GraceNamedOption> onSelected;

  @override
  State<GraceTargetPicker> createState() => _GraceTargetPickerState();
}

class _GraceTargetPickerState extends State<GraceTargetPicker> {
  final _items = <GraceNamedOption>[];
  int _request = 0;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final request = ++_request;
    final collected = <GraceNamedOption>[];
    var page = 1;
    var hasMore = true;
    try {
      while (hasMore && page <= 30) {
        final result = await context.read<AttendanceGraceSettingsCubit>().searchPickList(
          scopeType: widget.scopeType,
          search: '',
          page: page,
        );
        if (!mounted || request != _request) return;
        final seen = collected.map((item) => item.id).toSet();
        collected.addAll(result.items.where((item) => seen.add(item.id)));
        hasMore = result.hasMore && result.items.isNotEmpty;
        page++;
      }
      if (!mounted || request != _request) return;
      setState(() {
        _items
          ..clear()
          ..addAll(collected);
        _loading = false;
      });
    } catch (error) {
      if (!mounted || request != _request) return;
      setState(() => _loading = false);
      showErrorMessage(context: context, content: graceErrorMessage(error, context.localizations));
    }
  }

  String _optionLabel(GraceNamedOption? option) {
    if (option == null) return '';
    final subtitle = option.subtitle?.trim();
    if (subtitle == null || subtitle.isEmpty) return option.name;
    return '${option.name}\n$subtitle';
  }

  @override
  Widget build(BuildContext context) {
    if (_loading && _items.isEmpty) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(widget.label, style: context.textTheme.bodyMedium),
          const Gap(Spacing.small),
          const LinearProgressIndicator(),
        ],
      );
    }

    GraceNamedOption? selected;
    final selectedId = widget.selected?.id;
    if (selectedId != null && selectedId.isNotEmpty) {
      for (final item in _items) {
        if (item.id == selectedId) {
          selected = item;
          break;
        }
      }
      selected ??= widget.selected;
    }

    return CustomDropDown<GraceNamedOption>(
      labelText: widget.label,
      hintText: widget.hint ?? widget.label,
      items: _items,
      value: selected,
      enableSearch: true,
      itemModel: _optionLabel,
      onChanged: (option) {
        if (option != null) widget.onSelected(option);
      },
    );
  }
}
