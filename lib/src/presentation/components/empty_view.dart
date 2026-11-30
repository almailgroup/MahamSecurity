import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

import 'loading_indicator.dart';

class EmptyDataView extends StatelessWidget {
  const EmptyDataView({super.key, this.icon, required this.title, this.description, this.action});

  final Widget? icon;
  final String title;
  final String? description;
  final EmptyViewAction? action;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;

    final content = ConstrainedBox(
      constraints: LayoutConstraints.emptyView,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: Spacing.small),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null)
              Container(constraints: const BoxConstraints(maxWidth: 320, maxHeight: 320), child: icon),
            DefaultTextStyle.merge(style: textTheme.titleLarge, textAlign: TextAlign.center, child: Text(title)),
            if (!description.isNullOrEmpty) ...[
              const Gap(Spacing.small),
              Text(description ?? '', style: context.textTheme.titleSmall, textAlign: TextAlign.center),
            ],
            if (action != null) ...[const Gap(Spacing.large), action!],
          ],
        ),
      ),
    );

    return LayoutBuilder(
      builder: (context, constraints) {
        if (!constraints.hasBoundedHeight) {
          return Center(child: content);
        }
        return SingleChildScrollView(
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: constraints.maxHeight),
            child: Center(child: content),
          ),
        );
      },
    );
  }
}

class AccessDeniedView extends StatelessWidget {
  const AccessDeniedView({
    super.key,
    this.title,
    this.description,
    this.icon,
    this.action,
    this.showBackButton = true,
  });

  final String? title;
  final String? description;
  final Widget? icon;
  final EmptyViewAction? action;
  final bool showBackButton;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final theme = context.theme;
    final colorScheme = theme.colorScheme;
    final textTheme = theme.textTheme;

    final displayTitle = title ?? localizations.accessDenied;
    final displayDescription = description ?? localizations.youDontHavePermissionToAccessThisPage;

    return Center(
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xxLarge),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              height: 150,
              width: 150,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: colorScheme.primaryContainer.applyOpacity(0.18),
                boxShadow: [
                  BoxShadow(
                    color: colorScheme.primary.applyOpacity(0.06),
                    blurRadius: 20,
                    spreadRadius: 2,
                  ),
                ],
              ),
              child: Center(
                child: icon ??
                    LottieBuilder.asset(
                      LottieFiles.permission,
                      height: 125,
                      fit: BoxFit.contain,
                    ),
              ),
            ),
            const Gap(Spacing.xLarge),
            Text(
              displayTitle,
              style: textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
                color: colorScheme.onSurface,
                letterSpacing: -0.3,
              ),
              textAlign: TextAlign.center,
            ),
            const Gap(Spacing.small),
            Text(
              displayDescription,
              style: textTheme.bodyMedium?.copyWith(
                color: colorScheme.onSurfaceVariant,
                height: 1.45,
              ),
              textAlign: TextAlign.center,
            ),
            if (action != null) ...[
              const Gap(Spacing.xLarge),
              action!,
            ] else if (showBackButton && context.canPop()) ...[
              const Gap(Spacing.xLarge),
              EmptyViewAction(
                onPressed: () => context.pop(),
                label: localizations.goBack,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class EmptyViewAction extends StatelessWidget {
  const EmptyViewAction({super.key, required this.onPressed, required this.label});

  final VoidCallback onPressed;
  final String label;

  @override
  Widget build(BuildContext context) {
    return ElevatedButton(
      style: ElevatedButton.styleFrom(minimumSize: const Size(200, 48)),
      onPressed: onPressed,
      child: Text(label),
    );
  }
}

class EmptyStateView<B extends BlocBase<BaseState>> extends StatelessWidget {
  const EmptyStateView({super.key, required this.placeholder, this.loadingWidget, required this.onRetry});

  final Widget placeholder;
  final Widget? loadingWidget;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final loading = context.select<B, bool>((value) => value.state.loading);
    if (loading) {
      return loadingWidget ?? const Center(child: LoadingIndicator());
    }

    final error = context.select<B, Object?>((value) => value.state.error);
    if (error != null) {
      return Center(
        child: SingleChildScrollView(
          child: SafeArea(
            minimum: const EdgeInsets.all(Spacing.normal),
            child: DataErrorView(error: error, onRetry: onRetry),
          ),
        ),
      );
    }

    return placeholder;
  }
}

class DataErrorView extends StatelessWidget {
  const DataErrorView({super.key, required this.error, required this.onRetry});

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    switch (error) {
      case NetworkConnectionException():
        return InternetErrorView(onRetry: onRetry);

      case InternalServerException():
        return ServerErrorView(onRetry: onRetry);

      default:
        return UnknownErrorView(onRetry: onRetry);
    }
  }
}

class InternetErrorView extends StatelessWidget {
  const InternetErrorView({super.key, required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.noInternet, fit: BoxFit.contain),
      title: localizations.internetErrorTitle,
      description: localizations.internetErrorDescription,
      action: EmptyViewAction(onPressed: onRetry, label: localizations.tryAgainButtonLabel),
    );
  }
}

class ServerErrorView extends StatelessWidget {
  const ServerErrorView({super.key, required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.serverError, fit: BoxFit.contain),
      title: localizations.serverErrorTitle,
      description: localizations.serverErrorDescription,
      action: EmptyViewAction(onPressed: onRetry, label: localizations.tryAgainButtonLabel),
    );
  }
}

class UnknownErrorView extends StatelessWidget {
  const UnknownErrorView({super.key, required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.somethingWentWrong, fit: BoxFit.contain),
      title: localizations.unknownErrorTitle,
      description: localizations.unknownErrorDescription,
      action: EmptyViewAction(onPressed: onRetry, label: localizations.tryAgainButtonLabel),
    );
  }
}
